const VERTEX_SHADER_SOURCE = `#version 300 es
precision mediump float;
layout(location = 0) in vec4 a_position;
void main() { gl_Position = a_position; }
`;

// 60-degree rotated 2-octave simplex noise thresholded by an 8x8 Bayer matrix.
const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision mediump float;
uniform float u_time;
uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform vec4 u_colorBack;
uniform vec4 u_colorFront;
out vec4 fragColor;
#define PI 3.14159265358979323846
vec3 permute(vec3 x){return mod(((x*34.0)+1.0)*x,289.0);}
float snoise(vec2 v){
  const vec4 C=vec4(0.211324865405187,0.366025403784439,-0.577350269189626,0.024390243902439);
  vec2 i=floor(v+dot(v,C.yy));vec2 x0=v-i+dot(i,C.xx);
  vec2 i1=(x0.x>x0.y)?vec2(1.,0.):vec2(0.,1.);
  vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=mod(i,289.0);
  vec3 p=permute(permute(i.y+vec3(0.,i1.y,1.))+i.x+vec3(0.,i1.x,1.));
  vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.);
  m=m*m;m=m*m;
  vec3 x=2.*fract(p*C.www)-1.;vec3 h=abs(x)-.5;
  vec3 ox=floor(x+.5);vec3 a0=x-ox;
  m*=1.79284291400159-.85373472095314*(a0*a0+h*h);
  vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;
  return 130.*dot(m,g);
}
float getSimplexNoise(vec2 uv,float t){
  return .5*snoise(uv-vec2(0.,.3*t))+.5*snoise(2.*uv+vec2(0.,.32*t));
}
const int bayer8x8[64]=int[64](0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21);
float getBayerValue(vec2 uv){
  ivec2 pos=ivec2(mod(uv,8.));return float(bayer8x8[pos.y*8+pos.x])/64.;
}
void main(){
  float t=.5*u_time;
  vec2 uv=gl_FragCoord.xy/u_resolution.xy;
  float pxSize=4.*u_pixelRatio;
  vec2 pxSizeUv=gl_FragCoord.xy;
  pxSizeUv-=.5*u_resolution;
  pxSizeUv/=pxSize;
  uv=floor(pxSizeUv)*pxSize/u_resolution.xy;
  float r=60.*PI/180.;
  mat2 rot=mat2(cos(r),sin(r),-sin(r),cos(r));
  vec2 shape_uv=uv*(u_resolution.xy/u_pixelRatio/0.30);
  shape_uv=(rot*shape_uv+.5)*.001;
  float shape=smoothstep(.3,.9,.5+.5*getSimplexNoise(shape_uv,t));
  float dithering=getBayerValue(pxSizeUv)-.5;
  float res=step(.5,shape+dithering);
  vec3 fgColor=u_colorFront.rgb*u_colorFront.a;
  vec3 bgColor=u_colorBack.rgb*u_colorBack.a;
  vec3 color=fgColor*res+bgColor*(1.-u_colorFront.a*res);
  float opacity=u_colorFront.a*res+u_colorBack.a*(1.-u_colorFront.a*res);
  fragColor=vec4(color,opacity);
}
`;

const MAX_CANVAS_DIM = 960;
const FRAME_INTERVAL = 1000 / 30;
const COLOR_BACK: readonly [number, number, number, number] = [0.047, 0.047, 0.055, 1.0];
const COLOR_FRONT: readonly [number, number, number, number] = [0.14, 0.14, 0.15, 0.6];

interface Uniforms {
	time: WebGLUniformLocation | null;
	resolution: WebGLUniformLocation | null;
	pixelRatio: WebGLUniformLocation | null;
	colorBack: WebGLUniformLocation | null;
	colorFront: WebGLUniformLocation | null;
}

export class SplashShader {
	private readonly canvas: HTMLCanvasElement;
	private gl: WebGL2RenderingContext | null = null;
	private program: WebGLProgram | null = null;
	private vertexShader: WebGLShader | null = null;
	private fragmentShader: WebGLShader | null = null;
	private vao: WebGLVertexArrayObject | null = null;
	private vbo: WebGLBuffer | null = null;
	private uniforms: Uniforms | null = null;

	private rafId: number | null = null;
	private renderScale = 1;
	private startTime = 0;
	private lastFrameTime = 0;
	private elapsedTime = 0;
	private reducedMotion = false;
	private contextLost = false;
	private destroyed = false;
	private started = false;
	private motionQuery: MediaQueryList | null = null;
	private resizeObserver: ResizeObserver | null = null;

	private readonly onResize = (): void => {
		this.resize();
	};

	private readonly onVisibilityChange = (): void => {
		if (this.destroyed || this.contextLost) {
			return;
		}
		if (document.hidden) {
			this.stopLoop();
			return;
		}
		if (!this.reducedMotion) {
			this.startTime = performance.now() - this.elapsedTime * 1000;
			this.lastFrameTime = 0;
			this.startLoop();
		}
	};

	// Preventing default on webglcontextlost is required so the browser fires webglcontextrestored.
	private readonly onContextLost = (event: Event): void => {
		event.preventDefault();
		this.contextLost = true;
		this.stopLoop();
		this.releaseGlObjects();
	};

	private readonly onContextRestored = (): void => {
		if (this.destroyed) {
			return;
		}
		this.contextLost = false;
		if (!this.initGlResources()) {
			return;
		}
		this.resize();
		if (this.reducedMotion) {
			this.draw(this.elapsedTime);
		} else if (!document.hidden) {
			this.startTime = performance.now() - this.elapsedTime * 1000;
			this.lastFrameTime = 0;
			this.startLoop();
		}
	};

	private readonly onMotionChange = (event: MediaQueryListEvent): void => {
		this.reducedMotion = event.matches;
		if (this.destroyed || this.contextLost) {
			return;
		}
		if (this.reducedMotion) {
			this.stopLoop();
			this.draw(this.elapsedTime);
		} else if (!document.hidden) {
			this.startTime = performance.now() - this.elapsedTime * 1000;
			this.lastFrameTime = 0;
			this.startLoop();
		}
	};

	private readonly tick = (now: number): void => {
		if (this.destroyed || this.contextLost || this.reducedMotion || document.hidden) {
			this.rafId = null;
			return;
		}
		if (this.lastFrameTime === 0 || now - this.lastFrameTime >= FRAME_INTERVAL) {
			this.lastFrameTime = now;
			this.elapsedTime = (now - this.startTime) / 1000;
			this.draw(this.elapsedTime);
		}
		this.rafId = window.requestAnimationFrame(this.tick);
	};

	constructor(canvas: HTMLCanvasElement) {
		this.canvas = canvas;
	}

	public start(): boolean {
		if (this.destroyed || this.started) {
			return this.gl !== null;
		}

		const gl = this.canvas.getContext('webgl2', {
			alpha: true,
			premultipliedAlpha: false,
			antialias: false,
			powerPreference: 'low-power'
		});
		if (!gl) {
			return false;
		}

		this.gl = gl;
		if (!this.initGlResources()) {
			this.releaseGlObjects();
			this.gl = null;
			return false;
		}

		this.started = true;
		this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
		this.reducedMotion = this.motionQuery.matches;

		this.attachListeners();
		this.resize();

		if (!this.reducedMotion && !document.hidden) {
			this.startTime = performance.now();
			this.draw(0);
			this.startLoop();
		}

		return true;
	}

	public resize(): void {
		if (this.destroyed || !this.gl || this.contextLost) {
			return;
		}

		// Cap the backing buffer at MAX_CANVAS_DIM so the 8x8 Bayer block size and fill-rate stay bounded.
		const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
		const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
		const scale = Math.min(1, MAX_CANVAS_DIM / Math.max(w, h));

		this.renderScale = scale;

		const width = Math.max(1, Math.round(w * scale));
		const height = Math.max(1, Math.round(h * scale));

		if (this.canvas.width !== width || this.canvas.height !== height) {
			this.canvas.width = width;
			this.canvas.height = height;
		}

		this.gl.viewport(0, 0, width, height);

		if (this.reducedMotion) {
			this.draw(this.elapsedTime);
		}
	}

	public destroy(): void {
		if (this.destroyed) {
			return;
		}
		this.destroyed = true;
		this.stopLoop();
		this.detachListeners();
		this.releaseGlObjects();
		this.gl = null;
		this.motionQuery = null;
		this.resizeObserver = null;
		this.started = false;
	}

	private initGlResources(): boolean {
		const gl = this.gl;
		if (!gl) {
			return false;
		}

		const vertexShader = this.compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
		if (!vertexShader) {
			return false;
		}

		const fragmentShader = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
		if (!fragmentShader) {
			gl.deleteShader(vertexShader);
			return false;
		}

		const program = gl.createProgram();
		if (!program) {
			gl.deleteShader(vertexShader);
			gl.deleteShader(fragmentShader);
			return false;
		}

		gl.attachShader(program, vertexShader);
		gl.attachShader(program, fragmentShader);
		gl.linkProgram(program);

		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
			gl.deleteProgram(program);
			gl.deleteShader(vertexShader);
			gl.deleteShader(fragmentShader);
			return false;
		}

		const vao = gl.createVertexArray();
		const vbo = gl.createBuffer();
		if (!vao || !vbo) {
			if (vao) gl.deleteVertexArray(vao);
			if (vbo) gl.deleteBuffer(vbo);
			gl.deleteProgram(program);
			gl.deleteShader(vertexShader);
			gl.deleteShader(fragmentShader);
			return false;
		}

		gl.bindVertexArray(vao);
		gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
		gl.enableVertexAttribArray(0);
		gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
		gl.bindVertexArray(null);
		gl.bindBuffer(gl.ARRAY_BUFFER, null);

		this.vertexShader = vertexShader;
		this.fragmentShader = fragmentShader;
		this.program = program;
		this.vao = vao;
		this.vbo = vbo;
		this.uniforms = {
			time: gl.getUniformLocation(program, 'u_time'),
			resolution: gl.getUniformLocation(program, 'u_resolution'),
			pixelRatio: gl.getUniformLocation(program, 'u_pixelRatio'),
			colorBack: gl.getUniformLocation(program, 'u_colorBack'),
			colorFront: gl.getUniformLocation(program, 'u_colorFront')
		};

		return true;
	}

	private compileShader(
		gl: WebGL2RenderingContext,
		type: number,
		source: string
	): WebGLShader | null {
		const shader = gl.createShader(type);
		if (!shader) {
			return null;
		}
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			gl.deleteShader(shader);
			return null;
		}
		return shader;
	}

	private draw(timeSeconds: number): void {
		const gl = this.gl;
		if (!gl || !this.program || !this.vao || !this.uniforms || this.contextLost) {
			return;
		}

		gl.useProgram(this.program);
		gl.bindVertexArray(this.vao);

		gl.uniform1f(this.uniforms.time, timeSeconds);
		gl.uniform2f(this.uniforms.resolution, this.canvas.width, this.canvas.height);
		gl.uniform1f(this.uniforms.pixelRatio, this.renderScale);
		gl.uniform4f(this.uniforms.colorBack, ...COLOR_BACK);
		gl.uniform4f(this.uniforms.colorFront, ...COLOR_FRONT);

		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		gl.bindVertexArray(null);
	}

	private startLoop(): void {
		if (this.rafId !== null || this.destroyed || this.contextLost || this.reducedMotion) {
			return;
		}
		this.rafId = window.requestAnimationFrame(this.tick);
	}

	private stopLoop(): void {
		if (this.rafId !== null) {
			window.cancelAnimationFrame(this.rafId);
			this.rafId = null;
		}
	}

	private releaseGlObjects(): void {
		const gl = this.gl;
		if (!gl) {
			return;
		}
		if (this.vbo) {
			gl.deleteBuffer(this.vbo);
			this.vbo = null;
		}
		if (this.vao) {
			gl.deleteVertexArray(this.vao);
			this.vao = null;
		}
		if (this.program) {
			gl.deleteProgram(this.program);
			this.program = null;
		}
		if (this.vertexShader) {
			gl.deleteShader(this.vertexShader);
			this.vertexShader = null;
		}
		if (this.fragmentShader) {
			gl.deleteShader(this.fragmentShader);
			this.fragmentShader = null;
		}
		this.uniforms = null;
	}

	private attachListeners(): void {
		window.addEventListener('resize', this.onResize, { passive: true });
		window.addEventListener('orientationchange', this.onResize, { passive: true });
		document.addEventListener('visibilitychange', this.onVisibilityChange);
		this.canvas.addEventListener('webglcontextlost', this.onContextLost);
		this.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
		this.motionQuery?.addEventListener('change', this.onMotionChange);
		if (typeof ResizeObserver !== 'undefined') {
			this.resizeObserver = new ResizeObserver(this.onResize);
			this.resizeObserver.observe(this.canvas);
		}
	}

	private detachListeners(): void {
		window.removeEventListener('resize', this.onResize);
		window.removeEventListener('orientationchange', this.onResize);
		document.removeEventListener('visibilitychange', this.onVisibilityChange);
		this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
		this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
		this.motionQuery?.removeEventListener('change', this.onMotionChange);
		this.resizeObserver?.disconnect();
	}
}
