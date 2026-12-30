<script lang="ts">
	import { onMount } from 'svelte';
	import { SplashShader } from '../webgl/splashShader';

	let canvasElement: HTMLCanvasElement;

	onMount(() => {
		const shader = new SplashShader(canvasElement);
		shader.start();

		return () => {
			shader.destroy();
		};
	});
</script>

<canvas
	id="hero-shader-canvas"
	bind:this={canvasElement}
	class="hero-shader-canvas"
	aria-hidden="true"
></canvas>

<style>
	.hero-shader-canvas {
		position: fixed;
		inset: 0;
		width: 100vw;
		height: 100dvh;
		z-index: 0;
		opacity: 1;
		pointer-events: none;
		mix-blend-mode: normal;
		image-rendering: crisp-edges;
		image-rendering: pixelated;
		-webkit-mask-image: linear-gradient(rgb(0, 0, 0) 0%, rgb(0, 0, 0) 52%, rgba(0, 0, 0, 0) 100%);
		mask-image: linear-gradient(rgb(0, 0, 0) 0%, rgb(0, 0, 0) 52%, rgba(0, 0, 0, 0) 100%);
	}
</style>
