import type { LayoutServerLoad } from './$types';
import { fetchDiscordServer } from '../../lib/discord';
import { fetchDiscordBotInfo, readBotToken, resolveBotGuildId } from '../../lib/server/bot';
import { fetchGuildTelemetry } from '../../lib/server/telemetry';
import {
	getApplicationSettings,
	getBotSettings,
	getSessionStaff,
	isDatabaseConfigured,
	isDiscordOAuthConfigured,
	listApplications,
	listBots,
	listServerSnapshots,
	listStaff,
	recordServerSnapshot,
	upsertStaffMember,
	type StaffUser
} from '../../lib/server/db';

async function syncBannerFromBotToken(
	fetchFn: typeof fetch,
	staffUser: StaffUser
): Promise<StaffUser> {
	const botToken = await readBotToken();
	if (!botToken) {
		return staffUser;
	}
	try {
		const res = await fetchFn(`https://discord.com/api/v10/users/${staffUser.discordId}`, {
			headers: { Authorization: `Bot ${botToken}` }
		});
		if (!res.ok) return staffUser;
		const json: unknown = await res.json().catch(() => null);
		if (typeof json !== 'object' || json === null) return staffUser;
		const record = json as Record<string, unknown>;
		const username = typeof record.username === 'string' ? record.username : staffUser.username;
		const displayName =
			typeof record.global_name === 'string' && record.global_name
				? record.global_name
				: staffUser.displayName;
		const avatarHash = typeof record.avatar === 'string' ? record.avatar : null;
		const avatarUrl = avatarHash
			? `https://cdn.discordapp.com/avatars/${staffUser.discordId}/${avatarHash}.${avatarHash.startsWith('a_') ? 'gif' : 'png'}?size=256`
			: staffUser.avatarUrl;
		const bannerHash = typeof record.banner === 'string' ? record.banner : null;
		const bannerUrl = bannerHash
			? `https://cdn.discordapp.com/banners/${staffUser.discordId}/${bannerHash}.${bannerHash.startsWith('a_') ? 'gif' : 'png'}?size=600`
			: '';
		const bannerColor =
			typeof record.banner_color === 'string' && record.banner_color
				? record.banner_color
				: typeof record.accent_color === 'number'
					? `#${record.accent_color.toString(16).padStart(6, '0')}`
					: '';
		return await upsertStaffMember(
			staffUser.discordId,
			username,
			staffUser.role,
			displayName,
			avatarUrl,
			undefined,
			bannerUrl,
			bannerColor
		);
	} catch {
		return staffUser;
	}
}

export const load: LayoutServerLoad = async ({ cookies, fetch, setHeaders, url }) => {
	setHeaders({ 'Cache-Control': 'no-store' });

	const dbConfigured = isDatabaseConfigured();
	const oauthConfigured = isDiscordOAuthConfigured();
	const authError = url.searchParams.get('error');

	if (!dbConfigured || !oauthConfigured) {
		return {
			dbConfigured,
			oauthConfigured,
			authError,
			staffUser: null,
			applications: [],
			applicationSettings: { developer: false, moderator: true, media: true },
			staffList: [],
			discord: null,
			botInfo: null,
			isBotOwner: false,
			botSettings: null,
			bots: [],
			snapshots: [],
			telemetry: null
		};
	}

	let sessionStaff: StaffUser | null = null;
	try {
		sessionStaff = await getSessionStaff(cookies);
	} catch {
		sessionStaff = null;
	}

	if (!sessionStaff) {
		return {
			dbConfigured: true,
			oauthConfigured: true,
			authError,
			staffUser: null,
			applications: [],
			applicationSettings: { developer: false, moderator: true, media: true },
			staffList: [],
			discord: null,
			botInfo: null,
			isBotOwner: false,
			botSettings: null,
			bots: [],
			snapshots: [],
			telemetry: null
		};
	}

	const [
		staffUser,
		applications,
		applicationSettings,
		staffList,
		discord,
		botInfo,
		botSettings,
		bots
	] = await Promise.all([
		syncBannerFromBotToken(fetch, sessionStaff).catch(() => sessionStaff),
		listApplications().catch(() => []),
		getApplicationSettings().catch(() => ({ developer: false, moderator: true, media: true })),
		listStaff().catch(() => [sessionStaff]),
		fetchDiscordServer(fetch).catch(() => null),
		fetchDiscordBotInfo(fetch).catch(() => null),
		getBotSettings().catch(() => null),
		listBots().catch(() => [])
	]);

	if (discord) {
		await recordServerSnapshot(
			discord.guildId,
			discord.memberCount,
			discord.onlineCount,
			discord.boostCount
		).catch(() => undefined);
	}

	const botToken = await readBotToken();
	const resolvedGuildId =
		discord?.guildId ||
		botSettings?.guildId ||
		(await resolveBotGuildId(botToken, fetch));

	const [snapshots, telemetry] = await Promise.all([
		listServerSnapshots(120).catch(() => []),
		resolvedGuildId
			? fetchGuildTelemetry(resolvedGuildId, fetch).catch(() => null)
			: Promise.resolve(null)
	]);

	const isBotOwner = botInfo?.ownerId
		? staffUser.discordId === botInfo.ownerId
		: !botSettings?.tokenConfigured;

	return {
		dbConfigured: true,
		oauthConfigured: true,
		authError: null,
		staffUser,
		applications,
		applicationSettings,
		staffList,
		discord,
		botInfo,
		isBotOwner,
		botSettings: isBotOwner ? botSettings : null,
		bots: isBotOwner ? bots : [],
		snapshots,
		telemetry
	};
};
