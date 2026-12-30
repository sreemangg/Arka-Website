import { neon } from '@neondatabase/serverless';
import { getEnv } from './env';
import type { Cookies } from '@sveltejs/kit';
import { readSessionCookie, type StaffRole } from './auth';
import { decryptSecret, encryptSecret } from './crypto';

export type ApplicationStatus = 'pending' | 'approved' | 'rejected';
export type ApplicationRole = 'developer' | 'moderator' | 'media';

export interface ApplicationRoleSettings {
	readonly developer: boolean;
	readonly moderator: boolean;
	readonly media: boolean;
	readonly developerRoleId?: string;
	readonly moderatorRoleId?: string;
	readonly mediaRoleId?: string;
}

export interface ApplicationInput {
	readonly role: ApplicationRole;
	readonly discordId: string;
	readonly discordUsername: string;
	readonly is18Plus: string;
	readonly age: number;
	readonly timezone: string;
	readonly languages: string;
	readonly usedBots: string;
	readonly botList: string;
	readonly modDiscordBefore: string;
	readonly modDiscordDetails: string;
	readonly modOutsideDetails: string;
	readonly motivation: string;
	readonly activeTimesUtc: string;
	readonly dailyHours: string;
	readonly willing2fa: string;
	readonly modThoughtProcess: string;
	readonly betterOrWorse: string;
	readonly requestedChanges: string;
	readonly serverStateFeeling: string;
	readonly modStateFeeling: string;
	readonly minecraftIgn: string;
	readonly minecraftHours: string;
	readonly otherGames: string;
	readonly serverOpinion: string;
	readonly caseSpam: string;
	readonly caseDm: string;
	readonly caseEdate: string;
	readonly details?: Record<string, unknown>;
}

export interface StoredApplication extends ApplicationInput {
	readonly id: number;
	readonly status: ApplicationStatus;
	readonly details: Record<string, unknown>;
	readonly createdAt: string;
}

export interface StaffUser {
	readonly id: number;
	readonly discordId: string;
	readonly username: string;
	readonly displayName: string;
	readonly avatarUrl: string;
	readonly bannerUrl: string;
	readonly bannerColor: string;
	readonly role: StaffRole;
	readonly joinedAt: string;
	readonly createdAt: string;
}

export interface ServerSnapshot {
	readonly id: number;
	readonly guildId: string;
	readonly memberCount: number;
	readonly onlineCount: number;
	readonly boostCount: number;
	readonly recordedAt: string;
}

export interface BotSettings {
	readonly id?: number;
	readonly botId?: string;
	readonly name: string;
	readonly avatarDataUrl: string;
	readonly tokenConfigured: boolean;
	readonly guildId: string;
	readonly verified?: boolean;
	readonly isActive?: boolean;
	readonly updatedAt: string;
}

export interface BotEntry {
	readonly id: number;
	readonly botId: string;
	readonly name: string;
	readonly avatarDataUrl: string;
	readonly tokenConfigured: boolean;
	readonly guildId: string;
	readonly verified: boolean;
	readonly isActive: boolean;
	readonly updatedAt: string;
}

let schemaReady = false;
let schemaPromise: Promise<void> | null = null;

export function isDatabaseConfigured(): boolean {
	return getEnv('DATABASE_URL').length > 0;
}

export function isDiscordOAuthConfigured(): boolean {
	return getEnv('DISCORD_CLIENT_ID').length > 0 && getEnv('DISCORD_CLIENT_SECRET').length > 0;
}

function getSql() {
	const databaseUrl = getEnv('DATABASE_URL');
	if (!databaseUrl) {
		throw new Error('DATABASE_URL is not configured.');
	}
	return neon(databaseUrl);
}

export async function ensureSchema(): Promise<void> {
	if (schemaReady) {
		return;
	}
	if (!schemaPromise) {
		schemaPromise = runSchemaMigration().catch((err) => {
			schemaPromise = null;
			throw err;
		});
	}
	return schemaPromise;
}

async function runSchemaMigration(): Promise<void> {
	if (schemaReady) {
		return;
	}
	const sql = getSql();

	await sql`
		CREATE TABLE IF NOT EXISTS applications (
			id SERIAL PRIMARY KEY,
			status TEXT NOT NULL DEFAULT 'pending',
			role TEXT NOT NULL DEFAULT 'moderator',
			discord_id TEXT NOT NULL,
			discord_username TEXT NOT NULL,
			is_18_plus TEXT NOT NULL,
			age INTEGER NOT NULL,
			timezone TEXT NOT NULL,
			languages TEXT NOT NULL,
			used_bots TEXT NOT NULL,
			bot_list TEXT NOT NULL DEFAULT '',
			mod_discord_before TEXT NOT NULL,
			mod_discord_details TEXT NOT NULL DEFAULT '',
			mod_outside_details TEXT NOT NULL DEFAULT '',
			motivation TEXT NOT NULL,
			active_times_utc TEXT NOT NULL,
			daily_hours TEXT NOT NULL,
			willing_2fa TEXT NOT NULL,
			mod_thought_process TEXT NOT NULL,
			better_or_worse TEXT NOT NULL DEFAULT '',
			requested_changes TEXT NOT NULL DEFAULT '',
			server_state_feeling TEXT NOT NULL,
			mod_state_feeling TEXT NOT NULL,
			minecraft_ign TEXT NOT NULL,
			minecraft_hours TEXT NOT NULL,
			other_games TEXT NOT NULL DEFAULT '',
			server_opinion TEXT NOT NULL,
			case_spam TEXT NOT NULL,
			case_dm TEXT NOT NULL,
			case_edate TEXT NOT NULL,
			details JSONB NOT NULL DEFAULT '{}'::jsonb,
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)
	`;

	await sql`ALTER TABLE applications ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'moderator'`;
	await sql`ALTER TABLE applications ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}'::jsonb`;

	await sql`
		CREATE TABLE IF NOT EXISTS application_settings (
			id INTEGER PRIMARY KEY DEFAULT 1,
			developer_enabled BOOLEAN NOT NULL DEFAULT FALSE,
			moderator_enabled BOOLEAN NOT NULL DEFAULT TRUE,
			media_enabled BOOLEAN NOT NULL DEFAULT TRUE,
			developer_role_id TEXT NOT NULL DEFAULT '',
			moderator_role_id TEXT NOT NULL DEFAULT '',
			media_role_id TEXT NOT NULL DEFAULT '',
			updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)
	`;

	await sql`ALTER TABLE application_settings ADD COLUMN IF NOT EXISTS developer_role_id TEXT NOT NULL DEFAULT ''`;
	await sql`ALTER TABLE application_settings ADD COLUMN IF NOT EXISTS moderator_role_id TEXT NOT NULL DEFAULT ''`;
	await sql`ALTER TABLE application_settings ADD COLUMN IF NOT EXISTS media_role_id TEXT NOT NULL DEFAULT ''`;

	await sql`
		CREATE TABLE IF NOT EXISTS staff_members (
			id SERIAL PRIMARY KEY,
			discord_id TEXT NOT NULL UNIQUE,
			username TEXT NOT NULL,
			display_name TEXT NOT NULL DEFAULT '',
			avatar_url TEXT NOT NULL DEFAULT '',
			banner_url TEXT NOT NULL DEFAULT '',
			banner_color TEXT NOT NULL DEFAULT '',
			role TEXT NOT NULL DEFAULT 'staff',
			joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)
	`;
	await sql`ALTER TABLE staff_members ADD COLUMN IF NOT EXISTS display_name TEXT NOT NULL DEFAULT ''`;
	await sql`ALTER TABLE staff_members ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT ''`;
	await sql`ALTER TABLE staff_members ADD COLUMN IF NOT EXISTS banner_url TEXT NOT NULL DEFAULT ''`;
	await sql`ALTER TABLE staff_members ADD COLUMN IF NOT EXISTS banner_color TEXT NOT NULL DEFAULT ''`;
	await sql`ALTER TABLE staff_members ADD COLUMN IF NOT EXISTS joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`;

	await sql`
		CREATE TABLE IF NOT EXISTS server_snapshots (
			id SERIAL PRIMARY KEY,
			guild_id TEXT NOT NULL,
			member_count INTEGER NOT NULL,
			online_count INTEGER NOT NULL,
			boost_count INTEGER NOT NULL DEFAULT 0,
			recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)
	`;

	await sql`
		CREATE TABLE IF NOT EXISTS bot_settings (
			id INTEGER PRIMARY KEY DEFAULT 1,
			name TEXT NOT NULL DEFAULT '',
			avatar_data_url TEXT NOT NULL DEFAULT '',
			encrypted_token TEXT NOT NULL DEFAULT '',
			guild_id TEXT NOT NULL DEFAULT '',
			updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)
	`;

	await sql`
		CREATE TABLE IF NOT EXISTS bots (
			id SERIAL PRIMARY KEY,
			bot_id TEXT NOT NULL DEFAULT '',
			name TEXT NOT NULL DEFAULT '',
			avatar_data_url TEXT NOT NULL DEFAULT '',
			encrypted_token TEXT NOT NULL DEFAULT '',
			guild_id TEXT NOT NULL DEFAULT '',
			verified BOOLEAN NOT NULL DEFAULT FALSE,
			is_active BOOLEAN NOT NULL DEFAULT FALSE,
			updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)
	`;

	await sql`
		CREATE TABLE IF NOT EXISTS guild_telemetry_cache (
			guild_id TEXT PRIMARY KEY,
			payload JSONB NOT NULL,
			scanned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)
	`;

	// Keep the database clean of any leftover cache or legacy tables.
	await sql`DROP TABLE IF EXISTS webhook_profiles`;
	await sql`DROP TABLE IF EXISTS bot_profiles`;
	await sql`DROP TABLE IF EXISTS discord_cache`;
	await sql`DROP TABLE IF EXISTS staff_sessions`;
	await sql`DROP TABLE IF EXISTS staff_users`;
	await sql`DROP TABLE IF EXISTS minecraft_players`;

	schemaReady = true;
}

function mapApplicationRow(row: Record<string, unknown>): StoredApplication {
	const rawStatus = row.status;
	const status: ApplicationStatus =
		rawStatus === 'approved' || rawStatus === 'rejected' ? rawStatus : 'pending';
	const rawRole = row.role;
	const role: ApplicationRole =
		rawRole === 'developer' || rawRole === 'media' ? rawRole : 'moderator';
	const details =
		typeof row.details === 'object' && row.details !== null && !Array.isArray(row.details)
			? (row.details as Record<string, unknown>)
			: {};

	return {
		id: Number(row.id),
		status,
		role,
		discordId: String(row.discord_id ?? ''),
		discordUsername: String(row.discord_username ?? ''),
		is18Plus: String(row.is_18_plus ?? ''),
		age: Number(row.age ?? 0),
		timezone: String(row.timezone ?? ''),
		languages: String(row.languages ?? ''),
		usedBots: String(row.used_bots ?? ''),
		botList: String(row.bot_list ?? ''),
		modDiscordBefore: String(row.mod_discord_before ?? ''),
		modDiscordDetails: String(row.mod_discord_details ?? ''),
		modOutsideDetails: String(row.mod_outside_details ?? ''),
		motivation: String(row.motivation ?? ''),
		activeTimesUtc: String(row.active_times_utc ?? ''),
		dailyHours: String(row.daily_hours ?? ''),
		willing2fa: String(row.willing_2fa ?? ''),
		modThoughtProcess: String(row.mod_thought_process ?? ''),
		betterOrWorse: String(row.better_or_worse ?? ''),
		requestedChanges: String(row.requested_changes ?? ''),
		serverStateFeeling: String(row.server_state_feeling ?? ''),
		modStateFeeling: String(row.mod_state_feeling ?? ''),
		minecraftIgn: String(row.minecraft_ign ?? ''),
		minecraftHours: String(row.minecraft_hours ?? ''),
		otherGames: String(row.other_games ?? ''),
		serverOpinion: String(row.server_opinion ?? ''),
		caseSpam: String(row.case_spam ?? ''),
		caseDm: String(row.case_dm ?? ''),
		caseEdate: String(row.case_edate ?? ''),
		details,
		createdAt:
			row.created_at instanceof Date
				? row.created_at.toISOString()
				: String(row.created_at ?? '')
	};
}

export async function insertApplication(input: ApplicationInput): Promise<number> {
	await ensureSchema();
	const sql = getSql();
	const detailsJson = JSON.stringify(input.details ?? {});
	const rows = await sql`
		INSERT INTO applications (
			role, discord_id, discord_username, is_18_plus, age, timezone, languages,
			used_bots, bot_list, mod_discord_before, mod_discord_details, mod_outside_details,
			motivation, active_times_utc, daily_hours, willing_2fa, mod_thought_process,
			better_or_worse, requested_changes, server_state_feeling, mod_state_feeling,
			minecraft_ign, minecraft_hours, other_games, server_opinion,
			case_spam, case_dm, case_edate, details
		) VALUES (
			${input.role}, ${input.discordId}, ${input.discordUsername}, ${input.is18Plus}, ${input.age},
			${input.timezone}, ${input.languages}, ${input.usedBots}, ${input.botList},
			${input.modDiscordBefore}, ${input.modDiscordDetails}, ${input.modOutsideDetails},
			${input.motivation}, ${input.activeTimesUtc}, ${input.dailyHours}, ${input.willing2fa},
			${input.modThoughtProcess}, ${input.betterOrWorse}, ${input.requestedChanges},
			${input.serverStateFeeling}, ${input.modStateFeeling}, ${input.minecraftIgn},
			${input.minecraftHours}, ${input.otherGames}, ${input.serverOpinion},
			${input.caseSpam}, ${input.caseDm}, ${input.caseEdate}, ${detailsJson}::jsonb
		)
		RETURNING id
	`;
	return Number(rows[0]?.id ?? 0);
}

export async function getApplicationSettings(): Promise<ApplicationRoleSettings> {
	await ensureSchema();
	const sql = getSql();
	const rows = await sql`SELECT * FROM application_settings WHERE id = 1 LIMIT 1`;
	const row = rows[0];
	if (!row) {
		return {
			developer: false,
			moderator: true,
			media: true,
			developerRoleId: '',
			moderatorRoleId: '',
			mediaRoleId: ''
		};
	}
	return {
		developer: row.developer_enabled !== false,
		moderator: row.moderator_enabled !== false,
		media: row.media_enabled !== false,
		developerRoleId: String(row.developer_role_id ?? ''),
		moderatorRoleId: String(row.moderator_role_id ?? ''),
		mediaRoleId: String(row.media_role_id ?? '')
	};
}

export async function saveApplicationSettings(
	settings: ApplicationRoleSettings
): Promise<ApplicationRoleSettings> {
	await ensureSchema();
	const sql = getSql();
	const existing = await getApplicationSettings();
	const devRoleId =
		settings.developerRoleId !== undefined ? settings.developerRoleId.trim() : existing.developerRoleId ?? '';
	const modRoleId =
		settings.moderatorRoleId !== undefined ? settings.moderatorRoleId.trim() : existing.moderatorRoleId ?? '';
	const mediaRoleId =
		settings.mediaRoleId !== undefined ? settings.mediaRoleId.trim() : existing.mediaRoleId ?? '';

	const rows = await sql`
		INSERT INTO application_settings (
			id, developer_enabled, moderator_enabled, media_enabled,
			developer_role_id, moderator_role_id, media_role_id, updated_at
		)
		VALUES (
			1, ${settings.developer}, ${settings.moderator}, ${settings.media},
			${devRoleId}, ${modRoleId}, ${mediaRoleId}, NOW()
		)
		ON CONFLICT (id) DO UPDATE SET
			developer_enabled = EXCLUDED.developer_enabled,
			moderator_enabled = EXCLUDED.moderator_enabled,
			media_enabled = EXCLUDED.media_enabled,
			developer_role_id = EXCLUDED.developer_role_id,
			moderator_role_id = EXCLUDED.moderator_role_id,
			media_role_id = EXCLUDED.media_role_id,
			updated_at = NOW()
		RETURNING *
	`;
	const row = rows[0];
	return {
		developer: row.developer_enabled !== false,
		moderator: row.moderator_enabled !== false,
		media: row.media_enabled !== false,
		developerRoleId: String(row.developer_role_id ?? ''),
		moderatorRoleId: String(row.moderator_role_id ?? ''),
		mediaRoleId: String(row.media_role_id ?? '')
	};
}

export async function getApplicationById(id: number): Promise<StoredApplication | null> {
	await ensureSchema();
	const sql = getSql();
	const rows = await sql`SELECT * FROM applications WHERE id = ${id} LIMIT 1`;
	return rows[0] ? mapApplicationRow(rows[0]) : null;
}

export async function hasMediaApplicationForYoutube(
	youtubeKey: string,
	discordId?: string
): Promise<boolean> {
	await ensureSchema();
	const sql = getSql();
	const cleanKey = youtubeKey.trim().toLowerCase();
	const cleanDiscord = (discordId ?? '').trim();
	const rows = await sql`
		SELECT id
		FROM applications
		WHERE role = 'media'
			AND (
				LOWER(COALESCE(details->>'youtubeKey', '')) = ${cleanKey}
				OR (${cleanDiscord} <> '' AND discord_id = ${cleanDiscord})
			)
		LIMIT 1
	`;
	return rows.length > 0;
}

export async function hasActiveApplicationForUser(
	role: ApplicationRole,
	discordId: string,
	minecraftIgn: string
): Promise<boolean> {
	await ensureSchema();
	const sql = getSql();
	const rows = await sql`
		SELECT id
		FROM applications
		WHERE role = ${role}
			AND status IN ('pending', 'approved')
			AND (
				discord_id = ${discordId.trim()}
				OR LOWER(minecraft_ign) = ${minecraftIgn.trim().toLowerCase()}
			)
		LIMIT 1
	`;
	return rows.length > 0;
}

export async function listApplications(): Promise<StoredApplication[]> {
	await ensureSchema();
	const sql = getSql();
	const rows = await sql`SELECT * FROM applications ORDER BY created_at DESC`;
	return rows.map((row) => mapApplicationRow(row));
}

export async function updateApplicationStatus(
	id: number,
	status: ApplicationStatus
): Promise<boolean> {
	await ensureSchema();
	const sql = getSql();
	const rows = await sql`
		UPDATE applications
		SET status = ${status}
		WHERE id = ${id}
		RETURNING id
	`;
	return rows.length > 0;
}

export async function deleteApplication(id: number): Promise<boolean> {
	await ensureSchema();
	const sql = getSql();
	const rows = await sql`DELETE FROM applications WHERE id = ${id} RETURNING id`;
	return rows.length > 0;
}

function defaultDiscordAvatar(discordId: string): string {
	try {
		const idx = Number((BigInt(discordId) >> 22n) % 6n);
		return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
	} catch {
		return 'https://cdn.discordapp.com/embed/avatars/0.png';
	}
}

const DISCORD_EPOCH = 1420070400000n;

function discordAccountCreatedAt(discordId: string): string {
	if (!/^\d{17,19}$/.test(discordId)) {
		return '';
	}
	const timestampMs = Number((BigInt(discordId) >> 22n) + DISCORD_EPOCH);
	const date = new Date(timestampMs);
	return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

function mapStaffRow(row: Record<string, unknown>): StaffUser {
	const discordId = String(row.discord_id ?? '');
	const username = String(row.username ?? '');
	const displayName = String(row.display_name ?? '') || username;
	const avatarUrl = String(row.avatar_url ?? '') || defaultDiscordAvatar(discordId);
	const bannerUrl = String(row.banner_url ?? '');
	const bannerColor = String(row.banner_color ?? '');
	const joinedRaw = row.joined_at ?? row.created_at;
	const fallbackJoined =
		joinedRaw instanceof Date ? joinedRaw.toISOString() : String(joinedRaw ?? '');
	return {
		id: Number(row.id),
		discordId,
		username,
		displayName,
		avatarUrl,
		bannerUrl,
		bannerColor,
		role: row.role === 'admin' ? 'admin' : 'staff',
		joinedAt: discordAccountCreatedAt(discordId) || fallbackJoined,
		createdAt:
			row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? '')
	};
}

export async function findStaffByDiscordId(discordId: string): Promise<StaffUser | null> {
	await ensureSchema();
	const sql = getSql();
	const rows = await sql`
		SELECT id, discord_id, username, display_name, avatar_url, banner_url, banner_color, role, joined_at, created_at
		FROM staff_members
		WHERE discord_id = ${discordId} AND role IN ('staff', 'admin')
		LIMIT 1
	`;
	const row = rows[0];
	return row ? mapStaffRow(row) : null;
}

export async function upsertStaffMember(
	discordId: string,
	username: string,
	role: StaffRole,
	displayName = '',
	avatarUrl = '',
	joinedAt?: string,
	bannerUrl = '',
	bannerColor = ''
): Promise<StaffUser> {
	await ensureSchema();
	const sql = getSql();
	const resolvedDisplayName = displayName.trim() || username.trim();
	const resolvedAvatar = avatarUrl.trim() || defaultDiscordAvatar(discordId.trim());
	const resolvedBannerUrl = bannerUrl.trim();
	const resolvedBannerColor = bannerColor.trim();
	const hasExplicitJoinedAt = Boolean(joinedAt && joinedAt.trim());
	const resolvedJoinedAt = hasExplicitJoinedAt ? joinedAt!.trim() : new Date().toISOString();
	const rows = await sql`
		INSERT INTO staff_members (discord_id, username, display_name, avatar_url, banner_url, banner_color, role, joined_at)
		VALUES (
			${discordId.trim()},
			${username.trim()},
			${resolvedDisplayName},
			${resolvedAvatar},
			${resolvedBannerUrl},
			${resolvedBannerColor},
			${role},
			${resolvedJoinedAt}
		)
		ON CONFLICT (discord_id)
		DO UPDATE SET
			username = EXCLUDED.username,
			display_name = EXCLUDED.display_name,
			avatar_url = EXCLUDED.avatar_url,
			banner_url = EXCLUDED.banner_url,
			banner_color = EXCLUDED.banner_color,
			role = EXCLUDED.role,
			joined_at = CASE
				WHEN ${hasExplicitJoinedAt} THEN EXCLUDED.joined_at
				ELSE staff_members.joined_at
			END
		RETURNING id, discord_id, username, display_name, avatar_url, banner_url, banner_color, role, joined_at, created_at
	`;
	return mapStaffRow(rows[0]);
}

export async function getSessionStaff(cookies: Cookies): Promise<StaffUser | null> {
	if (!isDatabaseConfigured()) {
		return null;
	}
	const session = readSessionCookie(cookies);
	if (!session) {
		return null;
	}
	return findStaffByDiscordId(session.discordId);
}

export async function listStaff(): Promise<StaffUser[]> {
	await ensureSchema();
	const sql = getSql();
	const rows = await sql`
		SELECT id, discord_id, username, display_name, avatar_url, banner_url, banner_color, role, joined_at, created_at
		FROM staff_members
		ORDER BY created_at ASC
	`;
	return rows.map((row) => mapStaffRow(row));
}

export async function recordServerSnapshot(
	guildId: string,
	memberCount: number,
	onlineCount: number,
	boostCount: number
): Promise<void> {
	if (!guildId || memberCount <= 0) return;
	await ensureSchema();
	const sql = getSql();
	const latest = await sql`
		SELECT member_count, online_count, boost_count, recorded_at
		FROM server_snapshots
		WHERE guild_id = ${guildId}
		ORDER BY recorded_at DESC
		LIMIT 1
	`;
	if (latest[0]) {
		const ageMs = Date.now() - new Date(String(latest[0].recorded_at)).getTime();
		const same =
			Number(latest[0].member_count) === memberCount &&
			Number(latest[0].online_count) === onlineCount &&
			Number(latest[0].boost_count) === boostCount;
		// Record at most once every 5 minutes unless counts changed.
		if (ageMs < 5 * 60 * 1000 && same) {
			return;
		}
	}
	await sql`
		INSERT INTO server_snapshots (guild_id, member_count, online_count, boost_count)
		VALUES (${guildId}, ${memberCount}, ${onlineCount}, ${boostCount})
	`;
}

export async function listServerSnapshots(days = 120): Promise<ServerSnapshot[]> {
	await ensureSchema();
	const sql = getSql();
	const safeDays = Math.max(1, Math.min(365, Math.round(days)));
	const cutoff = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000).toISOString();
	const rows = await sql`
		SELECT id, guild_id, member_count, online_count, boost_count, recorded_at
		FROM server_snapshots
		WHERE recorded_at >= ${cutoff}
		ORDER BY recorded_at ASC
		LIMIT 2000
	`;
	return rows.map((row) => ({
		id: Number(row.id),
		guildId: String(row.guild_id ?? ''),
		memberCount: Number(row.member_count ?? 0),
		onlineCount: Number(row.online_count ?? 0),
		boostCount: Number(row.boost_count ?? 0),
		recordedAt: String(row.recorded_at ?? '')
	}));
}

let cachedDecryptedToken: { token: string; fetchedAt: number } | null = null;
const TOKEN_CACHE_TTL_MS = 15_000;

function mapBotEntryRow(row: Record<string, unknown>): BotEntry {
	const enc = String(row.encrypted_token ?? '');
	return {
		id: Number(row.id ?? 0),
		botId: String(row.bot_id ?? ''),
		name: String(row.name ?? ''),
		avatarDataUrl: String(row.avatar_data_url ?? ''),
		tokenConfigured: Boolean(enc && decryptSecret(enc)),
		guildId: String(row.guild_id ?? ''),
		verified: Boolean(row.verified),
		isActive: Boolean(row.is_active),
		updatedAt: String(row.updated_at ?? new Date().toISOString())
	};
}

async function migrateLegacyBotIfNeeded(): Promise<void> {
	const sql = getSql();
	const existing = await sql`SELECT id FROM bots LIMIT 1`;
	if (existing.length > 0) return;
	const legacy = await sql`SELECT * FROM bot_settings WHERE id = 1 LIMIT 1`;
	if (legacy.length === 0) return;
	const row = legacy[0];
	const enc = String(row.encrypted_token ?? '');
	const name = String(row.name ?? '');
	const avatar = String(row.avatar_data_url ?? '');
	if (!enc && !name && !avatar) return;
	await sql`
		INSERT INTO bots (name, avatar_data_url, encrypted_token, guild_id, is_active, updated_at)
		VALUES (${name}, ${avatar}, ${enc}, ${String(row.guild_id ?? '')}, TRUE, NOW())
	`;
}

export async function listBots(): Promise<BotEntry[]> {
	await ensureSchema();
	await migrateLegacyBotIfNeeded();
	const sql = getSql();
	const rows = await sql`SELECT * FROM bots ORDER BY is_active DESC, id ASC`;
	return rows.map(mapBotEntryRow);
}

export async function getActiveBot(): Promise<BotEntry | null> {
	const bots = await listBots();
	return bots.find((b) => b.isActive) ?? bots[0] ?? null;
}

export async function getBotSettings(): Promise<BotSettings> {
	const active = await getActiveBot();
	if (active) return active;
	return {
		name: '',
		avatarDataUrl: '',
		tokenConfigured: false,
		guildId: '',
		updatedAt: new Date().toISOString()
	};
}

export async function getDecryptedBotToken(): Promise<string> {
	if (cachedDecryptedToken && Date.now() - cachedDecryptedToken.fetchedAt < TOKEN_CACHE_TTL_MS) {
		return cachedDecryptedToken.token;
	}
	await ensureSchema();
	await migrateLegacyBotIfNeeded();
	const sql = getSql();
	const rows = await sql`
		SELECT encrypted_token
		FROM bots
		ORDER BY is_active DESC, id ASC
		LIMIT 1
	`;
	const enc = String(rows[0]?.encrypted_token ?? '');
	const token = enc ? decryptSecret(enc) : '';
	cachedDecryptedToken = { token, fetchedAt: Date.now() };
	return token;
}

export async function saveBotEntry(input: {
	id?: number;
	botId?: string;
	name: string;
	avatarDataUrl: string;
	botToken?: string;
	clearToken?: boolean;
	guildId?: string;
	verified?: boolean;
	setActive?: boolean;
}): Promise<BotEntry> {
	await ensureSchema();
	await migrateLegacyBotIfNeeded();
	const sql = getSql();

	let targetId = input.id;
	if (!targetId) {
		const active = await getActiveBot();
		if (active && !input.setActive) {
			targetId = active.id;
		}
	}

	if (targetId) {
		const existing = await sql`SELECT * FROM bots WHERE id = ${targetId} LIMIT 1`;
		if (existing.length > 0) {
			const prev = existing[0];
			let encryptedToken = String(prev.encrypted_token ?? '');
			if (input.clearToken) encryptedToken = '';
			else if (input.botToken?.trim()) encryptedToken = encryptSecret(input.botToken.trim());

			if (input.setActive) {
				await sql`UPDATE bots SET is_active = FALSE WHERE id != ${targetId}`;
			}

			const rows = await sql`
				UPDATE bots
				SET
					bot_id = ${input.botId !== undefined ? input.botId : String(prev.bot_id ?? '')},
					name = ${input.name.trim().slice(0, 80)},
					avatar_data_url = ${input.avatarDataUrl},
					encrypted_token = ${encryptedToken},
					guild_id = ${input.guildId !== undefined ? input.guildId.trim() : String(prev.guild_id ?? '')},
					verified = ${input.verified !== undefined ? input.verified : Boolean(prev.verified)},
					is_active = ${input.setActive !== undefined ? input.setActive : Boolean(prev.is_active)},
					updated_at = NOW()
				WHERE id = ${targetId}
				RETURNING *
			`;
			cachedDecryptedToken = null;
			return mapBotEntryRow(rows[0]);
		}
	}

	const encryptedToken = input.botToken?.trim() ? encryptSecret(input.botToken.trim()) : '';
	await sql`UPDATE bots SET is_active = FALSE`;
	const rows = await sql`
		INSERT INTO bots (bot_id, name, avatar_data_url, encrypted_token, guild_id, verified, is_active, updated_at)
		VALUES (
			${input.botId ?? ''},
			${input.name.trim().slice(0, 80)},
			${input.avatarDataUrl},
			${encryptedToken},
			${input.guildId?.trim() ?? ''},
			${Boolean(input.verified)},
			TRUE,
			NOW()
		)
		RETURNING *
	`;
	cachedDecryptedToken = null;
	return mapBotEntryRow(rows[0]);
}

export async function switchActiveBot(id: number): Promise<BotEntry | null> {
	await ensureSchema();
	const sql = getSql();
	const target = await sql`SELECT id FROM bots WHERE id = ${id} LIMIT 1`;
	if (target.length === 0) return null;
	await sql`UPDATE bots SET is_active = (id = ${id})`;
	cachedDecryptedToken = null;
	return getActiveBot();
}

export async function deleteBotEntry(id: number): Promise<void> {
	await ensureSchema();
	const sql = getSql();
	await sql`DELETE FROM bots WHERE id = ${id}`;
	const remaining = await sql`SELECT id, is_active FROM bots ORDER BY is_active DESC, id ASC`;
	if (remaining.length > 0 && !remaining.some((r) => Boolean(r.is_active))) {
		await sql`UPDATE bots SET is_active = TRUE WHERE id = ${Number(remaining[0].id)}`;
	}
	cachedDecryptedToken = null;
}

export async function getCachedGuildTelemetry<T>(
	guildId: string
): Promise<{ payload: T; scannedAt: string } | null> {
	if (!guildId) return null;
	await ensureSchema();
	const sql = getSql();
	const rows = await sql`
		SELECT payload, scanned_at
		FROM guild_telemetry_cache
		WHERE guild_id = ${guildId}
		LIMIT 1
	`;
	if (!rows[0] || !rows[0].payload) return null;
	return {
		payload: rows[0].payload as T,
		scannedAt: String(rows[0].scanned_at ?? new Date().toISOString())
	};
}

export async function saveCachedGuildTelemetry(guildId: string, payload: unknown): Promise<void> {
	if (!guildId) return;
	await ensureSchema();
	const sql = getSql();
	await sql`
		INSERT INTO guild_telemetry_cache (guild_id, payload, scanned_at)
		VALUES (${guildId}, ${JSON.stringify(payload)}::jsonb, NOW())
		ON CONFLICT (guild_id) DO UPDATE SET
			payload = EXCLUDED.payload,
			scanned_at = NOW()
	`;
}
