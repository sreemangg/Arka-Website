import type { RequestEvent } from '@sveltejs/kit';

let cfEnvSynced = false;

async function syncCloudflareEnv(): Promise<void> {
	if (cfEnvSynced) return;
	cfEnvSynced = true;
	try {
		const modName = 'cloudflare:workers';
		const mod = (await import(/* @vite-ignore */ modName)) as { env?: Record<string, unknown> };
		if (mod?.env) {
			for (const [key, value] of Object.entries(mod.env)) {
				if (typeof value === 'string' && !process.env[key]) {
					process.env[key] = value;
				}
			}
		}
	} catch {
		// Ignore outside Cloudflare Workers (e.g. local Node/Vite dev).
	}
}

export async function handle({
	event,
	resolve
}: {
	event: RequestEvent;
	resolve: (event: RequestEvent) => Promise<Response>;
}): Promise<Response> {
	await syncCloudflareEnv();

	const platformEnv = (event.platform as { env?: Record<string, unknown> } | undefined)?.env;
	if (platformEnv) {
		for (const [key, value] of Object.entries(platformEnv)) {
			if (typeof value === 'string' && !process.env[key]) {
				process.env[key] = value;
			}
		}
	}

	const response = await resolve(event);
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	return response;
}
