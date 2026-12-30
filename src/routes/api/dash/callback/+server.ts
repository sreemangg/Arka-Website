import { timingSafeEqual } from 'node:crypto';
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readBotToken } from '../../../../lib/server/bot';
import {
	consumeOAuthStateCookie,
	setSessionCookie,
	signSession
} from '../../../../lib/server/auth';
import {
	findStaffByDiscordId,
	isDatabaseConfigured,
	isDiscordOAuthConfigured,
	upsertStaffMember
} from '../../../../lib/server/db';
import { getEnv } from '../../../../lib/server/env';

const ARKA_GUILD_ID = '1305828317412462613';

function getStaffRoleIds(): string[] {
	return getEnv('DISCORD_STAFF_ROLE_IDS')
		.split(',')
		.map((id) => id.trim())
		.filter(Boolean);
}

function safeStateEqual(a: string, b: string): boolean {
	const ab = Buffer.from(a, 'utf8');
	const bb = Buffer.from(b, 'utf8');
	return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export const GET: RequestHandler = async ({ cookies, fetch, url }) => {
	if (!isDatabaseConfigured() || !isDiscordOAuthConfigured()) {
		redirect(302, '/dash?error=not_configured');
	}

	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	const expectedState = consumeOAuthStateCookie(cookies);

	if (!code || !state || !expectedState || !safeStateEqual(state, expectedState)) {
		redirect(302, '/dash?error=oauth_failed');
	}

	const clientId = getEnv('DISCORD_CLIENT_ID');
	const clientSecret = getEnv('DISCORD_CLIENT_SECRET');
	const redirectUri = getEnv('DISCORD_REDIRECT_URI') || `${url.origin}/api/dash/callback`;

	const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			client_id: clientId,
			client_secret: clientSecret,
			grant_type: 'authorization_code',
			code,
			redirect_uri: redirectUri
		})
	});

	if (!tokenRes.ok) {
		redirect(302, '/dash?error=oauth_failed');
	}

	const tokenJson: unknown = await tokenRes.json().catch(() => null);
	if (
		typeof tokenJson !== 'object' ||
		tokenJson === null ||
		typeof (tokenJson as Record<string, unknown>).access_token !== 'string'
	) {
		redirect(302, '/dash?error=oauth_failed');
	}

	const accessToken = String((tokenJson as Record<string, unknown>).access_token);

	const userRes = await fetch('https://discord.com/api/v10/users/@me', {
		headers: { Authorization: `Bearer ${accessToken}` }
	});
	if (!userRes.ok) {
		redirect(302, '/dash?error=oauth_failed');
	}

	const userJson: unknown = await userRes.json().catch(() => null);
	if (typeof userJson !== 'object' || userJson === null) {
		redirect(302, '/dash?error=oauth_failed');
	}
	const userRecord = userJson as Record<string, unknown>;
	const discordId = typeof userRecord.id === 'string' ? userRecord.id : '';
	const username = typeof userRecord.username === 'string' ? userRecord.username : '';
	const displayName =
		typeof userRecord.global_name === 'string' && userRecord.global_name
			? userRecord.global_name
			: username;
	const avatarHash = typeof userRecord.avatar === 'string' ? userRecord.avatar : null;
	const avatarUrl = avatarHash
		? `https://cdn.discordapp.com/avatars/${discordId}/${avatarHash}.${avatarHash.startsWith('a_') ? 'gif' : 'png'}?size=256`
		: '';
	const bannerHash = typeof userRecord.banner === 'string' ? userRecord.banner : null;
	const bannerUrl = bannerHash
		? `https://cdn.discordapp.com/banners/${discordId}/${bannerHash}.${bannerHash.startsWith('a_') ? 'gif' : 'png'}?size=600`
		: '';
	const bannerColor =
		typeof userRecord.banner_color === 'string' && userRecord.banner_color
			? userRecord.banner_color
			: typeof userRecord.accent_color === 'number'
				? `#${userRecord.accent_color.toString(16).padStart(6, '0')}`
				: '';

	if (!discordId || !username) {
		redirect(302, '/dash?error=oauth_failed');
	}

	let staffUser = await findStaffByDiscordId(discordId);
	const allowedRoleIds = getStaffRoleIds();

	let memberRes = await fetch(
		`https://discord.com/api/v10/users/@me/guilds/${ARKA_GUILD_ID}/member`,
		{
			headers: { Authorization: `Bearer ${accessToken}` }
		}
	).catch(() => null);

	if (!memberRes || !memberRes.ok) {
		const botToken = await readBotToken();
		if (botToken) {
			memberRes = await fetch(
				`https://discord.com/api/v10/guilds/${ARKA_GUILD_ID}/members/${encodeURIComponent(discordId)}`,
				{
					headers: { Authorization: `Bot ${botToken}` }
				}
			).catch(() => null);
		}
	}

	if (memberRes && memberRes.ok) {
		const memberJson: unknown = await memberRes.json().catch(() => null);
		const memberObj =
			typeof memberJson === 'object' && memberJson !== null
				? (memberJson as Record<string, unknown>)
				: null;
		const roles =
			memberObj && Array.isArray(memberObj.roles)
				? memberObj.roles.filter((r): r is string => typeof r === 'string')
				: [];
		const joinedAt =
			memberObj && typeof memberObj.joined_at === 'string' ? memberObj.joined_at : undefined;

		if (staffUser || roles.some((roleId) => allowedRoleIds.includes(roleId))) {
			staffUser = await upsertStaffMember(
				discordId,
				username,
				staffUser?.role ?? 'staff',
				displayName,
				avatarUrl,
				joinedAt,
				bannerUrl,
				bannerColor
			);
		}
	} else if (staffUser) {
		staffUser = await upsertStaffMember(
			discordId,
			username,
			staffUser.role,
			displayName,
			avatarUrl,
			undefined,
			bannerUrl,
			bannerColor
		);
	}

	if (!staffUser) {
		redirect(302, '/dash?error=unauthorized');
	}

	const sessionToken = signSession({
		discordId: staffUser.discordId,
		username: staffUser.username,
		role: staffUser.role
	});
	setSessionCookie(cookies, sessionToken);
	redirect(302, '/dash');
};
