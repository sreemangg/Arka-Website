import type { DiscordBotInfo } from '../discord';
import { getDecryptedBotToken } from './db';
import { getEnv } from './env';

const VERIFIED_BOT_FLAG = 1 << 16;
const INTENT_PRESENCE = 1 << 12;
const INTENT_PRESENCE_LIMITED = 1 << 13;
const INTENT_MEMBERS = 1 << 14;
const INTENT_MEMBERS_LIMITED = 1 << 15;
const INTENT_MESSAGE_CONTENT = 1 << 18;
const INTENT_MESSAGE_CONTENT_LIMITED = 1 << 19;

function readEnv(key: string): string {
	return getEnv(key);
}

export async function readBotToken(): Promise<string> {
	const dbToken = await getDecryptedBotToken().catch(() => '');
	return dbToken.replace(/^Bot\s+/i, '').trim();
}

function botAvatarCdn(id: string, hash: unknown): string | null {
	if (typeof hash !== 'string' || !hash) return null;
	const ext = hash.startsWith('a_') ? 'gif' : 'png';
	return `https://cdn.discordapp.com/avatars/${id}/${hash}.${ext}?size=256`;
}

function botBannerCdn(id: string, hash: unknown): string | null {
	if (typeof hash !== 'string' || !hash) return null;
	const ext = hash.startsWith('a_') ? 'gif' : 'png';
	return `https://cdn.discordapp.com/banners/${id}/${hash}.${ext}?size=600`;
}

function appIconCdn(id: string, hash: unknown): string | null {
	if (typeof hash !== 'string' || !hash) return null;
	return `https://cdn.discordapp.com/app-icons/${id}/${hash}.png?size=256`;
}

function parseIntents(appFlags: number): DiscordBotInfo['intents'] {
	return {
		messageContent: (appFlags & (INTENT_MESSAGE_CONTENT | INTENT_MESSAGE_CONTENT_LIMITED)) !== 0,
		serverMembers: (appFlags & (INTENT_MEMBERS | INTENT_MEMBERS_LIMITED)) !== 0,
		presence: (appFlags & (INTENT_PRESENCE | INTENT_PRESENCE_LIMITED)) !== 0
	};
}

let cachedBotInfo: { data: DiscordBotInfo; fetchedAt: number } | null = null;
let cachedGuildId = '';
const BOT_INFO_CACHE_MS = 15_000;

export function invalidateBotInfoCache(): void {
	cachedBotInfo = null;
}

export async function resolveBotGuildId(
	botToken: string,
	fetchFn: typeof fetch = fetch
): Promise<string> {
	if (cachedGuildId) return cachedGuildId;
	if (!botToken) return '';
	try {
		const res = await fetchWithRetry(fetchFn, 'https://discord.com/api/v10/users/@me/guilds', {
			headers: { Authorization: `Bot ${botToken}` },
			signal: AbortSignal.timeout(6000)
		});
		if (res.ok) {
			const guilds = (await res.json()) as Array<{ id?: unknown }>;
			if (Array.isArray(guilds) && typeof guilds[0]?.id === 'string') {
				cachedGuildId = guilds[0].id;
				return cachedGuildId;
			}
		}
	} catch {
		// Ignore network errors.
	}
	return '';
}

async function fetchWithRetry(
	fetchFn: typeof fetch,
	url: string,
	init?: RequestInit
): Promise<Response> {
	try {
		return await fetchFn(url, init);
	} catch {
		return await fetchFn(url, init);
	}
}

export async function fetchDiscordBotInfo(
	fetchFn: typeof fetch = fetch
): Promise<DiscordBotInfo | null> {
	const clientId = readEnv('DISCORD_CLIENT_ID');
	const clientSecret = readEnv('DISCORD_CLIENT_SECRET');
	const botToken = await readBotToken();

	if (
		cachedBotInfo &&
		cachedBotInfo.data.ownerId &&
		Date.now() - cachedBotInfo.fetchedAt < BOT_INFO_CACHE_MS
	) {
		return cachedBotInfo.data;
	}

	if (botToken) {
		try {
			const [userRes, appRes, guildsRes] = await Promise.all([
				fetchWithRetry(fetchFn, 'https://discord.com/api/v10/users/@me', {
					headers: { Authorization: `Bot ${botToken}` }
				}),
				fetchWithRetry(fetchFn, 'https://discord.com/api/v10/applications/@me', {
					headers: { Authorization: `Bot ${botToken}` }
				}).catch(() => null),
				fetchWithRetry(fetchFn, 'https://discord.com/api/v10/users/@me/guilds', {
					headers: { Authorization: `Bot ${botToken}` }
				}).catch(() => null)
			]);
			if (userRes.ok) {
				const user = (await userRes.json()) as Record<string, unknown>;
				const app =
					appRes && appRes.ok
						? ((await appRes.json().catch(() => null)) as Record<string, unknown> | null)
						: null;
				const guilds =
					guildsRes && guildsRes.ok
						? ((await guildsRes.json().catch(() => [])) as unknown[])
						: [];
				const id = typeof user.id === 'string' ? user.id : clientId;
				const flags =
					typeof user.public_flags === 'number'
						? user.public_flags
						: typeof user.flags === 'number'
							? user.flags
							: 0;
				const appFlags = app && typeof app.flags === 'number' ? app.flags : 0;
				const username =
					typeof user.username === 'string' && user.username ? user.username : 'Arka SMP';
				const displayName =
					(typeof user.global_name === 'string' && user.global_name) || username;
				const applicationName =
					app && typeof app.name === 'string' && app.name ? app.name : displayName;
				const bio =
					app && typeof app.description === 'string' ? app.description : '';
				const appOwner =
					app && typeof app.owner === 'object' && app.owner !== null
						? (app.owner as Record<string, unknown>)
						: null;
				const appTeam =
					app && typeof app.team === 'object' && app.team !== null
						? (app.team as Record<string, unknown>)
						: null;
				const ownerId =
					(appOwner && typeof appOwner.id === 'string' && appOwner.id) ||
					(appTeam && typeof appTeam.owner_user_id === 'string' && appTeam.owner_user_id) ||
					'';
				const info: DiscordBotInfo = {
					id,
					ownerId,
					name: displayName,
					username,
					applicationName,
					bio,
					avatarUrl: botAvatarCdn(id, user.avatar),
					bannerUrl: botBannerCdn(id, user.banner),
					verified: (flags & VERIFIED_BOT_FLAG) !== 0,
					tokenConfigured: true,
					botConnected: true,
					serverCount: Array.isArray(guilds) ? guilds.length : 0,
					intents: parseIntents(appFlags)
				};
				cachedBotInfo = { data: info, fetchedAt: Date.now() };
				return info;
			}
		} catch {
			// Fall through to cached or client_credentials lookup.
		}
	}

	if (cachedBotInfo) {
		return cachedBotInfo.data;
	}

	if (clientId && clientSecret) {
		try {
			const tokenRes = await fetchFn('https://discord.com/api/v10/oauth2/token', {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'client_credentials',
					scope: 'identify',
					client_id: clientId,
					client_secret: clientSecret
				})
			});
			if (tokenRes.ok) {
				const tokenJson = (await tokenRes.json()) as Record<string, unknown>;
				const accessToken =
					typeof tokenJson.access_token === 'string' ? tokenJson.access_token : '';
				if (accessToken) {
					const appRes = await fetchFn('https://discord.com/api/v10/oauth2/applications/@me', {
						headers: { Authorization: `Bearer ${accessToken}` }
					});
					if (appRes.ok) {
						const app = (await appRes.json()) as Record<string, unknown>;
						const appId = typeof app.id === 'string' ? app.id : clientId;
						const appFlags = typeof app.flags === 'number' ? app.flags : 0;
						const bot =
							typeof app.bot === 'object' && app.bot !== null
								? (app.bot as Record<string, unknown>)
								: null;
						const botId = bot && typeof bot.id === 'string' ? bot.id : appId;
						const botFlags =
							bot && typeof bot.public_flags === 'number'
								? bot.public_flags
								: bot && typeof bot.flags === 'number'
									? bot.flags
									: 0;
						const username =
							(bot && typeof bot.username === 'string' && bot.username) ||
							(typeof app.name === 'string' && app.name) ||
							'Arka SMP';
						const applicationName =
							typeof app.name === 'string' && app.name ? app.name : username;
						const appOwner =
							typeof app.owner === 'object' && app.owner !== null
								? (app.owner as Record<string, unknown>)
								: null;
						const appTeam =
							typeof app.team === 'object' && app.team !== null
								? (app.team as Record<string, unknown>)
								: null;
						const ownerId =
							(appOwner && typeof appOwner.id === 'string' && appOwner.id) ||
							(appTeam && typeof appTeam.owner_user_id === 'string' && appTeam.owner_user_id) ||
							'';
						return {
							id: botId,
							ownerId,
							name: username,
							username,
							applicationName,
							bio: typeof app.description === 'string' ? app.description : '',
							avatarUrl:
								botAvatarCdn(botId, bot?.avatar) ?? appIconCdn(appId, app.icon),
							bannerUrl: botBannerCdn(botId, bot?.banner),
							verified: (botFlags & VERIFIED_BOT_FLAG) !== 0,
							tokenConfigured: Boolean(botToken),
							botConnected: false,
							serverCount: 0,
							intents: parseIntents(appFlags)
						};
					}
				}
			}
		} catch {
			// Fall through to public RPC lookup.
		}
	}

	if (clientId) {
		try {
			const rpcRes = await fetchFn(
				`https://discord.com/api/v10/applications/${encodeURIComponent(clientId)}/rpc`
			);
			if (rpcRes.ok) {
				const app = (await rpcRes.json()) as Record<string, unknown>;
				const appId = typeof app.id === 'string' ? app.id : clientId;
				const name = typeof app.name === 'string' && app.name ? app.name : 'Arka SMP';
				const appFlags = typeof app.flags === 'number' ? app.flags : 0;
				return {
					id: appId,
					name,
					username: name,
					applicationName: name,
					bio: typeof app.description === 'string' ? app.description : '',
					avatarUrl: appIconCdn(appId, app.icon),
					bannerUrl: null,
					verified: false,
					tokenConfigured: Boolean(botToken),
					botConnected: false,
					serverCount: 0,
					intents: parseIntents(appFlags)
				};
			}
		} catch {
			// Ignore network errors.
		}
	}

	if (botToken) {
		return {
			id: clientId || '0',
			name: 'Arka SMP',
			username: 'Arka SMP',
			applicationName: 'Arka SMP',
			bio: '',
			avatarUrl: null,
			bannerUrl: null,
			verified: false,
			tokenConfigured: true,
			botConnected: false,
			serverCount: 0,
			intents: { messageContent: false, serverMembers: false, presence: false }
		};
	}

	return null;
}
