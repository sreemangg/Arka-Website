import { fetchDiscordServer } from '../discord';
import { readBotToken, resolveBotGuildId } from './bot';
import { getEnv } from './env';
import type {
	ApplicationRole,
	ApplicationRoleSettings,
	ApplicationStatus,
	StoredApplication
} from './db';

function readEnvRoleId(role: ApplicationRole): string {
	const key =
		role === 'developer'
			? 'DISCORD_DEVELOPER_ROLE_ID'
			: role === 'moderator'
				? 'DISCORD_MODERATOR_ROLE_ID'
				: 'DISCORD_MEDIA_ROLE_ID';
	const val = getEnv(key);
	return /^\d{17,20}$/.test(val) ? val : '';
}

const COMPONENTS_V2_FLAG = 1 << 15; // 32768

const ROLE_LABELS: Record<ApplicationRole, string> = {
	developer: 'Developer',
	moderator: 'Moderator',
	media: 'Media'
};

const ROLE_NAME_HINTS: Record<ApplicationRole, readonly string[]> = {
	developer: ['developer', 'dev'],
	moderator: ['moderator', 'mod'],
	media: ['media', 'youtuber', 'creator']
};

export interface ApplicationActionDispatchResult {
	readonly dmSent: boolean;
	readonly dmError: string;
	readonly roleAssigned: boolean;
	readonly roleError: string;
}

async function resolveTargetRoleId(
	guildId: string,
	botToken: string,
	role: ApplicationRole,
	settings: ApplicationRoleSettings,
	fetchFn: typeof fetch
): Promise<string> {
	const configured =
		(role === 'developer'
			? settings.developerRoleId
			: role === 'moderator'
				? settings.moderatorRoleId
				: settings.mediaRoleId) || readEnvRoleId(role);
	if (configured && /^\d{17,20}$/.test(configured)) {
		return configured;
	}

	const res = await fetchFn(
		`https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/roles`,
		{
			headers: { Authorization: `Bot ${botToken}` },
			signal: AbortSignal.timeout(8000)
		}
	).catch(() => null);
	if (!res?.ok) return '';

	const roles = (await res.json().catch(() => null)) as Array<Record<string, unknown>> | null;
	if (!Array.isArray(roles)) return '';

	const hints = ROLE_NAME_HINTS[role];
	const exact = roles.find(
		(r) => typeof r.name === 'string' && hints.includes(r.name.trim().toLowerCase())
	);
	if (exact && typeof exact.id === 'string') return exact.id;

	const partial = roles.find(
		(r) =>
			typeof r.name === 'string' &&
			hints.some((h) => r.name && String(r.name).toLowerCase().includes(h))
	);
	return partial && typeof partial.id === 'string' ? partial.id : '';
}

function buildComponentsV2Payload(
	app: StoredApplication,
	status: 'approved' | 'rejected',
	guildName: string,
	roleAssigned: boolean
) {
	const roleLabel = ROLE_LABELS[app.role];
	const isApproved = status === 'approved';
	const accentColor = isApproved ? 0x23a55a : 0xd83a42;

	const headerText = isApproved
		? `### Application Approved\nHey **${app.minecraftIgn}**, your **${roleLabel}** application for **${guildName}** has been **approved**.`
		: `### Application Update\nHey **${app.minecraftIgn}**, thank you for applying for **${roleLabel}** on **${guildName}**. Unfortunately, your application was not accepted this time.`;

	const footerText = isApproved
		? roleAssigned
			? `-# Your **${roleLabel}** role has been assigned automatically. Welcome to the team!`
			: `-# Welcome to the team! Staff will finish setting up your **${roleLabel}** role shortly.`
		: `-# You are welcome to improve and re-apply in the future.`;

	return {
		flags: COMPONENTS_V2_FLAG,
		components: [
			{
				type: 17,
				accent_color: accentColor,
				components: [
					{
						type: 10,
						content: headerText
					},
					{
						type: 14,
						divider: true,
						spacing: 1
					},
					{
						type: 10,
						content: footerText
					}
				]
			}
		]
	};
}

export async function dispatchApplicationDecision(
	app: StoredApplication,
	status: ApplicationStatus,
	settings: ApplicationRoleSettings,
	fetchFn: typeof fetch = fetch
): Promise<ApplicationActionDispatchResult> {
	if (status === 'pending') {
		return { dmSent: false, dmError: '', roleAssigned: false, roleError: '' };
	}

	const botToken = await readBotToken();
	if (!botToken) {
		return {
			dmSent: false,
			dmError: 'No active bot token configured.',
			roleAssigned: false,
			roleError: status === 'approved' ? 'No active bot token configured.' : ''
		};
	}

	const discordServer = await fetchDiscordServer(fetchFn).catch(() => null);
	const guildName = discordServer?.name || 'Arka SMP';
	const guildId =
		discordServer?.guildId || (await resolveBotGuildId(botToken, fetchFn).catch(() => ''));

	let roleAssigned = false;
	let roleError = '';

	if (status === 'approved') {
		if (!guildId) {
			roleError = 'Guild ID could not be resolved.';
		} else {
			const roleId = await resolveTargetRoleId(guildId, botToken, app.role, settings, fetchFn);
			if (!roleId) {
				roleError = `No Discord role configured or matched for ${ROLE_LABELS[app.role]}.`;
			} else {
				const roleRes = await fetchFn(
					`https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(app.discordId)}/roles/${encodeURIComponent(roleId)}`,
					{
						method: 'PUT',
						headers: {
							Authorization: `Bot ${botToken}`,
							'X-Audit-Log-Reason': `Approved ${ROLE_LABELS[app.role]} application (#${app.id})`
						},
						signal: AbortSignal.timeout(8000)
					}
				).catch(() => null);

				if (roleRes?.ok) {
					roleAssigned = true;
				} else if (roleRes) {
					const errJson = (await roleRes.json().catch(() => null)) as Record<string, unknown> | null;
					roleError =
						typeof errJson?.message === 'string' && errJson.message
							? errJson.message
							: `Discord role API ${roleRes.status}`;
				} else {
					roleError = 'Failed to reach Discord to assign role.';
				}
			}
		}
	}

	let dmSent = false;
	let dmError = '';

	const dmChannelRes = await fetchFn('https://discord.com/api/v10/users/@me/channels', {
		method: 'POST',
		headers: {
			Authorization: `Bot ${botToken}`,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({ recipient_id: app.discordId }),
		signal: AbortSignal.timeout(8000)
	}).catch(() => null);

	if (!dmChannelRes?.ok) {
		dmError = dmChannelRes ? `Could not open DM (${dmChannelRes.status})` : 'Could not reach Discord DM API.';
		return { dmSent, dmError, roleAssigned, roleError };
	}

	const dmChannel = (await dmChannelRes.json().catch(() => null)) as Record<string, unknown> | null;
	const channelId = typeof dmChannel?.id === 'string' ? dmChannel.id : '';
	if (!channelId) {
		return { dmSent: false, dmError: 'Invalid DM channel response.', roleAssigned, roleError };
	}

	const payload = buildComponentsV2Payload(app, status, guildName, roleAssigned);
	const msgRes = await fetchFn(
		`https://discord.com/api/v10/channels/${encodeURIComponent(channelId)}/messages`,
		{
			method: 'POST',
			headers: {
				Authorization: `Bot ${botToken}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify(payload),
			signal: AbortSignal.timeout(8000)
		}
	).catch(() => null);

	if (msgRes?.ok) {
		dmSent = true;
	} else if (msgRes) {
		const errJson = (await msgRes.json().catch(() => null)) as Record<string, unknown> | null;
		dmError =
			typeof errJson?.message === 'string' && errJson.message
				? errJson.message
				: `Discord DM API ${msgRes.status}`;
	} else {
		dmError = 'Failed to send Discord DM.';
	}

	return { dmSent, dmError, roleAssigned, roleError };
}
