import { defineConfig, defineWorker } from '@cloudflare/config/public';

export default defineConfig({
	worker: defineWorker({
		name: 'arkasmp-app',
		compatibilityDate: '2026-01-01',
		compatibilityFlags: ['nodejs_compat']
	})
});
