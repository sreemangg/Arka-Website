/**
 * Reads a private server environment variable across Cloudflare Workers
 * (`cloudflare:workers` env synced in `hooks.server.ts`) and Node/Vite.
 */
export function getEnv(key: string): string {
	const procVal = process.env[key]?.trim();
	if (procVal) return procVal.replace(/^["']|["']$/g, '');

	try {
		process.loadEnvFile?.();
	} catch {
		// Ignore when running without a local .env file (e.g. Cloudflare Workers).
	}

	const loadedVal = process.env[key]?.trim() ?? '';
	return loadedVal.replace(/^["']|["']$/g, '');
}
