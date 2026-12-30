import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { fetchDiscordServer } from '../../../../lib/discord';
import {
	fetchDiscordBotInfo,
	invalidateBotInfoCache,
	resolveBotGuildId
} from '../../../../lib/server/bot';
import {
	deleteBotEntry,
	getActiveBot,
	getDecryptedBotToken,
	getSessionStaff,
	listBots,
	recordServerSnapshot,
	saveBotEntry,
	switchActiveBot
} from '../../../../lib/server/db';
import { fetchGuildTelemetry } from '../../../../lib/server/telemetry';

const VERIFIED_BOT_FLAG = 1 << 16;

function asString(val: unknown, fallback = ''): string {
	return typeof val === 'string' ? val : fallback;
}

async function ensureOwner(cookies: Parameters<RequestHandler>[0]['cookies'], fetchFn: typeof fetch) {
	const staff = await getSessionStaff(cookies);
	if (!staff) return { status: 401 as const, error: 'Unauthorized' };
	const botInfo = await fetchDiscordBotInfo(fetchFn).catch(() => null);
	const active = await getActiveBot().catch(() => null);
	const isAllowed = botInfo?.ownerId
		? staff.discordId === botInfo.ownerId
		: !active?.tokenConfigured;
	if (!isAllowed) {
		return { status: 403 as const, error: 'Only the bot owner can manage bots.' };
	}
	return { status: 200 as const, staff, botInfo };
}

async function scanServerWithActiveToken(fetchFn: typeof fetch) {
	const activeToken = await getDecryptedBotToken();
	if (!activeToken) return { scannedGuildId: '', telemetryReady: false };
	const discord = await fetchDiscordServer(fetchFn).catch(() => null);
	const scannedGuildId =
		discord?.guildId || (await resolveBotGuildId(activeToken, fetchFn).catch(() => ''));
	if (discord) {
		await recordServerSnapshot(
			discord.guildId,
			discord.memberCount,
			discord.onlineCount,
			discord.boostCount
		).catch(() => undefined);
	}
	let telemetryReady = false;
	if (scannedGuildId) {
		const telemetry = await fetchGuildTelemetry(scannedGuildId, fetchFn, true).catch(() => null);
		telemetryReady = Boolean(telemetry?.botConnected);
	}
	return { scannedGuildId, telemetryReady };
}

export const GET: RequestHandler = async ({ cookies, fetch }) => {
	try {
		const auth = await ensureOwner(cookies, fetch);
		if (auth.status !== 200) {
			return json({ error: auth.error }, { status: auth.status });
		}
		const [bots, activeBot] = await Promise.all([listBots(), getActiveBot()]);
		return json({ bots, activeBot }, { headers: { 'Cache-Control': 'no-store' } });
	} catch {
		return json({ error: 'Failed to load bots.' }, { status: 500 });
	}
};

function sanitizeAvatarInput(raw: unknown): string {
	if (typeof raw !== 'string') return '';
	const trimmed = raw.trim();
	if (!trimmed || trimmed === '__remove__') return trimmed;
	if (/^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
		return trimmed.length <= 1_500_000 ? trimmed : '';
	}
	if (trimmed.startsWith('https://cdn.discordapp.com/')) {
		return trimmed.slice(0, 512);
	}
	return '';
}

export const PUT: RequestHandler = async ({ cookies, fetch, request }) => {
	try {
		const auth = await ensureOwner(cookies, fetch);
		if (auth.status !== 200) {
			return json({ error: auth.error }, { status: auth.status });
		}

		const body: unknown = await request.json().catch(() => null);
		if (typeof body !== 'object' || body === null) {
			return json({ error: 'Invalid payload.' }, { status: 400 });
		}
		const b = body as Record<string, unknown>;
		const id = typeof b.id === 'number' && Number.isFinite(b.id) ? b.id : undefined;
		const setActive = b.setActive === true;
		let name = asString(b.name).trim().slice(0, 80);
		let avatarDataUrl = sanitizeAvatarInput(b.avatarDataUrl);
		const rawToken = asString(b.botToken).replace(/^Bot\s+/i, '').trim();
		const clearToken = b.clearToken === true;

		let verifiedBotId: string | undefined;
		let verifiedFlag: boolean | undefined;

		if (rawToken) {
			const verifyRes = await fetch('https://discord.com/api/v10/users/@me', {
				headers: { Authorization: `Bot ${rawToken}` },
				signal: AbortSignal.timeout(10000)
			}).catch(() => null);
			if (!verifyRes?.ok) {
				return json(
					{ error: 'Invalid Discord bot token. Please verify the token and try again.' },
					{ status: 400 }
				);
			}
			const me = (await verifyRes.json().catch(() => null)) as Record<string, unknown> | null;
			if (me) {
				if (typeof me.id === 'string') verifiedBotId = me.id;
				const flags = typeof me.public_flags === 'number' ? me.public_flags : 0;
				verifiedFlag = (flags & VERIFIED_BOT_FLAG) !== 0;
				if (!name) {
					name =
						(typeof me.global_name === 'string' && me.global_name) ||
						(typeof me.username === 'string' && me.username) ||
						'Arka SMP';
				}
				if (!avatarDataUrl && typeof me.id === 'string' && typeof me.avatar === 'string' && me.avatar) {
					const ext = me.avatar.startsWith('a_') ? 'gif' : 'png';
					avatarDataUrl = `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.${ext}?size=256`;
				}
			}
		}

		let saved = await saveBotEntry({
			id,
			botId: verifiedBotId,
			name,
			avatarDataUrl,
			botToken: rawToken || undefined,
			clearToken,
			verified: verifiedFlag,
			setActive
		});
		invalidateBotInfoCache();

		const activeToken = clearToken ? '' : rawToken || (await getDecryptedBotToken());
		let discordSynced = false;
		let discordError = '';

		if (activeToken) {
			const patchPayload: Record<string, unknown> = {};
			if (name && auth.botInfo?.name && name !== auth.botInfo.name) {
				patchPayload.username = name.slice(0, 32);
			}
			if (avatarDataUrl.startsWith('data:image/')) {
				patchPayload.avatar = avatarDataUrl;
			} else if (avatarDataUrl === '__remove__') {
				patchPayload.avatar = null;
			}

			if (Object.keys(patchPayload).length > 0) {
				const patchRes = await fetch('https://discord.com/api/v10/users/@me', {
					method: 'PATCH',
					headers: {
						Authorization: `Bot ${activeToken}`,
						'Content-Type': 'application/json'
					},
					body: JSON.stringify(patchPayload),
					signal: AbortSignal.timeout(15000)
				}).catch(() => null);

				if (patchRes?.ok) {
					discordSynced = true;
					invalidateBotInfoCache();
				} else if (patchRes) {
					const errJson = (await patchRes.json().catch(() => null)) as Record<string, unknown> | null;
					discordError =
						typeof errJson?.message === 'string' && errJson.message
							? errJson.message
							: `Discord API ${patchRes.status}`;
				}
			}
		}

		const { scannedGuildId, telemetryReady } = await scanServerWithActiveToken(fetch);
		if (scannedGuildId && scannedGuildId !== saved.guildId) {
			saved = await saveBotEntry({
				id: saved.id,
				name: saved.name,
				avatarDataUrl: saved.avatarDataUrl,
				guildId: scannedGuildId
			});
		}

		const bots = await listBots();
		return json({
			settings: saved,
			bots,
			discordSynced,
			discordError,
			scannedGuildId,
			telemetryReady
		});
	} catch {
		return json({ error: 'Database error saving bot settings.' }, { status: 500 });
	}
};

export const PATCH: RequestHandler = async ({ cookies, fetch, request }) => {
	try {
		const auth = await ensureOwner(cookies, fetch);
		if (auth.status !== 200) {
			return json({ error: auth.error }, { status: auth.status });
		}
		const body: unknown = await request.json().catch(() => null);
		const id =
			typeof body === 'object' && body !== null && typeof (body as Record<string, unknown>).id === 'number'
				? Number((body as Record<string, unknown>).id)
				: 0;
		if (!id) {
			return json({ error: 'Invalid bot id.' }, { status: 400 });
		}
		const active = await switchActiveBot(id);
		if (!active) {
			return json({ error: 'Bot not found.' }, { status: 404 });
		}
		invalidateBotInfoCache();
		const { scannedGuildId, telemetryReady } = await scanServerWithActiveToken(fetch);
		const bots = await listBots();
		return json({ settings: active, bots, scannedGuildId, telemetryReady });
	} catch {
		return json({ error: 'Failed to switch bot.' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async ({ cookies, fetch, request }) => {
	try {
		const auth = await ensureOwner(cookies, fetch);
		if (auth.status !== 200) {
			return json({ error: auth.error }, { status: auth.status });
		}
		const body: unknown = await request.json().catch(() => null);
		const id =
			typeof body === 'object' && body !== null && typeof (body as Record<string, unknown>).id === 'number'
				? Number((body as Record<string, unknown>).id)
				: 0;
		if (!id) {
			return json({ error: 'Invalid bot id.' }, { status: 400 });
		}
		await deleteBotEntry(id);
		invalidateBotInfoCache();
		const bots = await listBots();
		return json({ bots });
	} catch {
		return json({ error: 'Failed to delete bot.' }, { status: 500 });
	}
};
