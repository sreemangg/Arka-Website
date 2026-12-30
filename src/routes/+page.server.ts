import type { PageServerLoad } from './$types';
import { fetchDiscordServer } from '../lib/discord';
import { getApplicationSettings, isDatabaseConfigured } from '../lib/server/db';

export const load: PageServerLoad = async ({ fetch }) => {
	const [server, rawSettings] = await Promise.all([
		fetchDiscordServer(fetch),
		isDatabaseConfigured()
			? getApplicationSettings().catch(() => ({ developer: false, moderator: true, media: true }))
			: Promise.resolve({ developer: false, moderator: true, media: true })
	]);

	// Expose only boolean open/closed flags publicly — keep internal Discord role IDs server-only.
	const applicationSettings = {
		developer: rawSettings.developer,
		moderator: rawSettings.moderator,
		media: rawSettings.media
	};

	return { server, applicationSettings };
};
