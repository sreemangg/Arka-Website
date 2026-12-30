import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createOAuthState, setOAuthStateCookie } from '../../../../lib/server/auth';
import { isDatabaseConfigured, isDiscordOAuthConfigured } from '../../../../lib/server/db';
import { getEnv } from '../../../../lib/server/env';

export const GET: RequestHandler = async ({ cookies, url }) => {
	if (!isDatabaseConfigured() || !isDiscordOAuthConfigured()) {
		redirect(302, '/dash?error=not_configured');
	}

	const clientId = getEnv('DISCORD_CLIENT_ID');
	const redirectUri = getEnv('DISCORD_REDIRECT_URI') || `${url.origin}/api/dash/callback`;
	const state = createOAuthState();
	setOAuthStateCookie(cookies, state);

	const params = new URLSearchParams({
		client_id: clientId,
		response_type: 'code',
		redirect_uri: redirectUri,
		scope: 'identify guilds.members.read',
		state
	});

	redirect(302, `https://discord.com/oauth2/authorize?${params.toString()}`, { external: true });
};
