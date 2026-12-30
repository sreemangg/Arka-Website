import { readBotToken } from './bot';
import { getCachedGuildTelemetry, saveCachedGuildTelemetry } from './db';

export interface ModAuditAction {
	readonly id: string;
	readonly action: 'Ban' | 'Kick' | 'Timeout' | 'Unban';
	readonly target: string;
	readonly moderator: string;
	readonly reason: string;
	readonly createdAt: string;
}

export interface TelemetryRankItem {
	readonly name: string;
	readonly value: string;
}

export interface GuildRoleOption {
	readonly id: string;
	readonly name: string;
}

export interface GuildTelemetry {
	readonly botConnected: boolean;
	readonly channelCount: number;
	readonly textChannelCount: number;
	readonly voiceChannelCount: number;
	readonly announcementChannelCount: number;
	readonly roleCount: number;
	readonly inviteCount: number;
	readonly eventCount: number;
	readonly bansCount: number;
	readonly kicksCount: number;
	readonly timeoutsCount: number;
	readonly recentModActions: readonly ModAuditAction[];
	readonly topTextChannels: readonly TelemetryRankItem[];
	readonly topVoiceChannels: readonly TelemetryRankItem[];
	readonly topRoles: readonly TelemetryRankItem[];
	readonly guildRoles?: readonly GuildRoleOption[];
	readonly topInvites: readonly TelemetryRankItem[];
	readonly topEvents: readonly TelemetryRankItem[];
}

const EMPTY_TELEMETRY: GuildTelemetry = {
	botConnected: false,
	channelCount: 0,
	textChannelCount: 0,
	voiceChannelCount: 0,
	announcementChannelCount: 0,
	roleCount: 0,
	inviteCount: 0,
	eventCount: 0,
	bansCount: 0,
	kicksCount: 0,
	timeoutsCount: 0,
	recentModActions: [],
	topTextChannels: [],
	topVoiceChannels: [],
	topRoles: [],
	topInvites: [],
	topEvents: []
};

function snowflakeToIso(id: string): string {
	try {
		const discordEpoch = 1420070400000n;
		const ms = Number((BigInt(id) >> 22n) + discordEpoch);
		return Number.isFinite(ms) ? new Date(ms).toISOString() : new Date().toISOString();
	} catch {
		return new Date().toISOString();
	}
}

async function fetchWithRetry(
	fetchFn: typeof fetch,
	url: string,
	init: RequestInit
): Promise<Response> {
	try {
		return await fetchFn(url, init);
	} catch {
		return await fetchFn(url, init);
	}
}

async function fetchJsonArray(
	fetchFn: typeof fetch,
	url: string,
	botToken: string
): Promise<Record<string, unknown>[]> {
	try {
		const res = await fetchWithRetry(fetchFn, url, {
			headers: { Authorization: `Bot ${botToken}` },
			signal: AbortSignal.timeout(8000)
		});
		if (!res.ok) return [];
		const data: unknown = await res.json();
		return Array.isArray(data)
			? data.filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
			: [];
	} catch {
		return [];
	}
}

const TELEMETRY_CACHE_TTL_MS = 60_000;

export async function fetchGuildTelemetry(
	guildId: string,
	fetchFn: typeof fetch = fetch,
	forceRefresh = false
): Promise<GuildTelemetry> {
	if (!guildId) {
		return EMPTY_TELEMETRY;
	}

	const cached = await getCachedGuildTelemetry<GuildTelemetry>(guildId).catch(() => null);
	if (
		!forceRefresh &&
		cached &&
		Date.now() - Date.parse(cached.scannedAt) < TELEMETRY_CACHE_TTL_MS
	) {
		return cached.payload;
	}

	const botToken = await readBotToken();
	if (!botToken) {
		return cached?.payload ?? EMPTY_TELEMETRY;
	}

	const base = `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}`;
	const [channels, roles, invites, events, auditRes] = await Promise.all([
		fetchJsonArray(fetchFn, `${base}/channels`, botToken),
		fetchJsonArray(fetchFn, `${base}/roles`, botToken),
		fetchJsonArray(fetchFn, `${base}/invites`, botToken),
		fetchJsonArray(fetchFn, `${base}/scheduled-events`, botToken),
		fetchWithRetry(fetchFn, `${base}/audit-logs?limit=50`, {
			headers: { Authorization: `Bot ${botToken}` },
			signal: AbortSignal.timeout(8000)
		}).catch(() => null)
	]);

	let textChannelCount = 0;
	let voiceChannelCount = 0;
	let announcementChannelCount = 0;
	const topTextChannels: TelemetryRankItem[] = [];
	const topVoiceChannels: TelemetryRankItem[] = [];
	for (const ch of channels) {
		const t = Number(ch.type ?? -1);
		const name = typeof ch.name === 'string' ? ch.name : 'channel';
		if (t === 0) {
			textChannelCount += 1;
			if (topTextChannels.length < 10) {
				topTextChannels.push({ name: `#${name}`, value: 'Text' });
			}
		} else if (t === 2 || t === 13) {
			voiceChannelCount += 1;
			if (topVoiceChannels.length < 10) {
				topVoiceChannels.push({ name, value: t === 13 ? 'Stage' : 'Voice' });
			}
		} else if (t === 5) {
			announcementChannelCount += 1;
			if (topTextChannels.length < 10) {
				topTextChannels.push({ name: `#${name}`, value: 'Announcement' });
			}
		}
	}

	const guildRoles: GuildRoleOption[] = [...roles]
		.filter((r) => typeof r.id === 'string' && typeof r.name === 'string' && r.name !== '@everyone' && !r.managed)
		.sort((a, b) => Number(b.position ?? 0) - Number(a.position ?? 0))
		.map((r) => ({
			id: String(r.id),
			name: String(r.name)
		}));

	const topRoles: TelemetryRankItem[] = [...roles]
		.filter((r) => typeof r.name === 'string' && r.name !== '@everyone')
		.sort((a, b) => Number(b.position ?? 0) - Number(a.position ?? 0))
		.slice(0, 10)
		.map((r) => ({
			name: `@${String(r.name)}`,
			value: r.hoist ? 'Hoisted' : 'Role'
		}));

	const topInvites: TelemetryRankItem[] = [...invites]
		.sort((a, b) => Number(b.uses ?? 0) - Number(a.uses ?? 0))
		.slice(0, 10)
		.map((inv) => ({
			name: `discord.gg/${String(inv.code ?? '')}`,
			value: `${Number(inv.uses ?? 0).toLocaleString()} uses`
		}));

	const topEvents: TelemetryRankItem[] = events.slice(0, 10).map((ev) => ({
		name: String(ev.name ?? 'Event'),
		value: `${Number(ev.user_count ?? 0).toLocaleString()} interested`
	}));

	let bansCount = 0;
	let kicksCount = 0;
	let timeoutsCount = 0;
	const recentModActions: ModAuditAction[] = [];

	if (auditRes && auditRes.ok) {
		const auditJson = (await auditRes.json().catch(() => null)) as Record<string, unknown> | null;
		const usersArr = Array.isArray(auditJson?.users) ? auditJson.users : [];
		const userMap = new Map<string, string>();
		for (const u of usersArr) {
			if (typeof u === 'object' && u !== null) {
				const rec = u as Record<string, unknown>;
				if (typeof rec.id === 'string' && typeof rec.username === 'string') {
					userMap.set(rec.id, rec.username);
				}
			}
		}

		const entries = Array.isArray(auditJson?.audit_log_entries) ? auditJson.audit_log_entries : [];
		for (const raw of entries) {
			if (typeof raw !== 'object' || raw === null) continue;
			const entry = raw as Record<string, unknown>;
			const actionType = Number(entry.action_type ?? -1);
			const id = String(entry.id ?? '');
			const modId = String(entry.user_id ?? '');
			const targetId = String(entry.target_id ?? '');
			const reason = typeof entry.reason === 'string' ? entry.reason : '';
			const moderator = userMap.get(modId) ?? (modId || 'Staff');
			const target = userMap.get(targetId) ?? (targetId || 'Member');
			const createdAt = id ? snowflakeToIso(id) : new Date().toISOString();

			if (actionType === 22) {
				bansCount += 1;
				recentModActions.push({ id, action: 'Ban', target, moderator, reason, createdAt });
			} else if (actionType === 23) {
				recentModActions.push({ id, action: 'Unban', target, moderator, reason, createdAt });
			} else if (actionType === 20) {
				kicksCount += 1;
				recentModActions.push({ id, action: 'Kick', target, moderator, reason, createdAt });
			} else if (actionType === 24 && Array.isArray(entry.changes)) {
				const hasTimeout = entry.changes.some(
					(c) =>
						typeof c === 'object' &&
						c !== null &&
						(c as Record<string, unknown>).key === 'communication_disabled_until'
				);
				if (hasTimeout) {
					timeoutsCount += 1;
					recentModActions.push({ id, action: 'Timeout', target, moderator, reason, createdAt });
				}
			}
		}
	}

	const result: GuildTelemetry = {
		botConnected: true,
		channelCount: channels.length,
		textChannelCount,
		voiceChannelCount,
		announcementChannelCount,
		roleCount: roles.length,
		inviteCount: invites.length,
		eventCount: events.length,
		bansCount,
		kicksCount,
		timeoutsCount,
		recentModActions,
		topTextChannels,
		topVoiceChannels,
		topRoles,
		guildRoles,
		topInvites,
		topEvents
	};

	await saveCachedGuildTelemetry(guildId, result).catch(() => undefined);
	return result;
}
