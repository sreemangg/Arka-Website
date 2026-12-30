import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { dispatchApplicationDecision } from '../../../lib/server/applicationNotify';
import { checkRateLimit } from '../../../lib/server/rateLimit';
import {
	deleteApplication,
	getApplicationById,
	getApplicationSettings,
	getSessionStaff,
	hasActiveApplicationForUser,
	hasMediaApplicationForYoutube,
	insertApplication,
	isDatabaseConfigured,
	listApplications,
	updateApplicationStatus,
	type ApplicationInput,
	type ApplicationRole,
	type ApplicationStatus
} from '../../../lib/server/db';
import {
	parseYoutubeChannelUrl,
	verifyYoutubeChannelPublic
} from '../../../lib/server/youtube';

const NO_STORE = { 'Cache-Control': 'no-store' };

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function readStr(obj: Record<string, unknown>, key: string, maxLen = 2000): string {
	const value = obj[key];
	return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

function sanitizeHttpUrl(raw: string): string {
	const trimmed = raw.trim();
	if (!trimmed) return '';
	try {
		const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
		if ((u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.')) {
			return u.toString();
		}
	} catch {
		return '';
	}
	return '';
}

function parseRole(raw: unknown): ApplicationRole | null {
	if (raw === 'developer' || raw === 'moderator' || raw === 'media') {
		return raw;
	}
	if (raw === undefined || raw === null || raw === '') {
		return 'moderator';
	}
	return null;
}

function parseApplicationInput(body: unknown): ApplicationInput | null {
	if (!isRecord(body)) {
		return null;
	}
	const role = parseRole(body.role);
	if (!role) return null;

	const discordId = readStr(body, 'discordId');
	const discordUsername = readStr(body, 'discordUsername');
	const age = Number(body.age);
	const minecraftIgn = readStr(body, 'minecraftIgn');
	const motivation = readStr(body, 'motivation');

	if (
		!/^\d{17,19}$/.test(discordId) ||
		discordUsername.length < 2 ||
		!Number.isInteger(age) ||
		age < 13 ||
		age > 99 ||
		!/^[a-zA-Z0-9_]{3,16}$/.test(minecraftIgn) ||
		motivation.length < 5
	) {
		return null;
	}

	const rawDetails = isRecord(body.details) ? body.details : {};
	const details: Record<string, unknown> = {};

	if (role === 'developer') {
		const techStack = readStr(rawDetails, 'techStack');
		const rawGithub = readStr(rawDetails, 'githubUrl');
		const rawWebsite = readStr(rawDetails, 'websiteUrl');
		const experienceYears = readStr(rawDetails, 'experienceYears');
		const pastProjects = readStr(rawDetails, 'pastProjects');

		let normalizedGithub = '';
		try {
			const gh = new URL(rawGithub.startsWith('http') ? rawGithub : `https://${rawGithub}`);
			if (gh.hostname.toLowerCase().replace(/^www\./, '') === 'github.com' && gh.pathname.length > 1) {
				normalizedGithub = gh.toString();
			}
		} catch {
			normalizedGithub = '';
		}

		let normalizedWebsite = '';
		try {
			const web = new URL(rawWebsite.startsWith('http') ? rawWebsite : `https://${rawWebsite}`);
			if ((web.protocol === 'https:' || web.protocol === 'http:') && web.hostname.includes('.')) {
				normalizedWebsite = web.toString();
			}
		} catch {
			normalizedWebsite = '';
		}

		if (
			techStack.length < 2 ||
			pastProjects.length < 5 ||
			!normalizedGithub ||
			!normalizedWebsite
		) {
			return null;
		}
		details.techStack = techStack;
		details.githubUrl = normalizedGithub;
		details.websiteUrl = normalizedWebsite;
		details.experienceYears = experienceYears;
		details.pastProjects = pastProjects;
	}

	if (role === 'media') {
		const youtubeUrl = readStr(rawDetails, 'youtubeUrl');
		const parsedYt = parseYoutubeChannelUrl(youtubeUrl);
		if (!parsedYt) {
			return null;
		}
		details.youtubeUrl = parsedYt.normalizedUrl;
		details.youtubeKey = parsedYt.youtubeKey;
		details.channelTitle = readStr(rawDetails, 'channelTitle');
		if (typeof rawDetails.detectedSubscribers === 'number') {
			details.detectedSubscribers = rawDetails.detectedSubscribers;
		}
		details.contentStyle = readStr(rawDetails, 'contentStyle', 120);
		details.uploadFrequency = readStr(rawDetails, 'uploadFrequency', 120);
		details.sampleVideoUrl = sanitizeHttpUrl(readStr(rawDetails, 'sampleVideoUrl', 512));
	}

	return {
		role,
		discordId,
		discordUsername,
		is18Plus: readStr(body, 'is18Plus') || (age >= 18 ? 'Yes' : 'No'),
		age,
		timezone: readStr(body, 'timezone'),
		languages: readStr(body, 'languages'),
		usedBots: readStr(body, 'usedBots') || 'Yes',
		botList: readStr(body, 'botList'),
		modDiscordBefore: readStr(body, 'modDiscordBefore') || 'Yes',
		modDiscordDetails: readStr(body, 'modDiscordDetails'),
		modOutsideDetails: readStr(body, 'modOutsideDetails'),
		motivation,
		activeTimesUtc: readStr(body, 'activeTimesUtc'),
		dailyHours: readStr(body, 'dailyHours') || '2-4 hours',
		willing2fa: readStr(body, 'willing2fa') || 'Yes',
		modThoughtProcess: readStr(body, 'modThoughtProcess'),
		betterOrWorse: readStr(body, 'betterOrWorse'),
		requestedChanges: readStr(body, 'requestedChanges'),
		serverStateFeeling: readStr(body, 'serverStateFeeling'),
		modStateFeeling: readStr(body, 'modStateFeeling'),
		minecraftIgn,
		minecraftHours: readStr(body, 'minecraftHours'),
		otherGames: readStr(body, 'otherGames'),
		serverOpinion: readStr(body, 'serverOpinion'),
		caseSpam: readStr(body, 'caseSpam'),
		caseDm: readStr(body, 'caseDm'),
		caseEdate: readStr(body, 'caseEdate'),
		details
	};
}

export const POST: RequestHandler = async ({ fetch, getClientAddress, request }) => {
	if (!checkRateLimit(`apply:${getClientAddress()}`, 6, 60_000)) {
		return json(
			{ error: 'Too many application attempts. Please wait a minute.' },
			{ status: 429, headers: NO_STORE }
		);
	}
	if (!isDatabaseConfigured()) {
		return json({ error: 'Database is not configured.' }, { status: 503, headers: NO_STORE });
	}
	const body: unknown = await request.json().catch(() => null);
	const input = parseApplicationInput(body);
	if (!input) {
		return json({ error: 'Invalid application data.' }, { status: 400, headers: NO_STORE });
	}

	const settings = await getApplicationSettings().catch(() => ({
		developer: false,
		moderator: true,
		media: true
	}));
	if (!settings[input.role]) {
		return json(
			{ error: `${input.role[0].toUpperCase()}${input.role.slice(1)} applications are currently closed.` },
			{ status: 403, headers: NO_STORE }
		);
	}

	const alreadyActive = await hasActiveApplicationForUser(
		input.role,
		input.discordId,
		input.minecraftIgn
	);
	if (alreadyActive) {
		return json(
			{
				error: `You already have an active or approved ${input.role} application for this Discord ID or Minecraft IGN.`
			},
			{ status: 409, headers: NO_STORE }
		);
	}

	if (input.role === 'media') {
		const youtubeUrl = typeof input.details?.youtubeUrl === 'string' ? input.details.youtubeUrl : '';
		const youtubeKey = typeof input.details?.youtubeKey === 'string' ? input.details.youtubeKey : '';
		const alreadyApplied = await hasMediaApplicationForYoutube(youtubeKey, input.discordId);
		if (alreadyApplied) {
			return json(
				{
					error:
						'You have already submitted a Media application with this YouTube channel or Discord account. Only one YouTube application is allowed.'
				},
				{ status: 409, headers: NO_STORE }
			);
		}
		const ytCheck = await verifyYoutubeChannelPublic(youtubeUrl, false, fetch);
		if (!ytCheck.ok || !ytCheck.checks || !ytCheck.checks.every((c) => c.met)) {
			return json(
				{
					error:
						ytCheck.error ??
						'Your YouTube channel does not meet all Media requirements.'
				},
				{ status: 400, headers: NO_STORE }
			);
		}
	}

	const id = await insertApplication(input);
	return json({ id }, { status: 201, headers: NO_STORE });
};

export const GET: RequestHandler = async ({ cookies }) => {
	const staff = await getSessionStaff(cookies);
	if (!staff) {
		return json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
	}
	const applications = await listApplications();
	return json({ applications }, { headers: NO_STORE });
};

export const PATCH: RequestHandler = async ({ cookies, fetch, request }) => {
	const staff = await getSessionStaff(cookies);
	if (!staff) {
		return json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
	}
	const body: unknown = await request.json().catch(() => null);
	if (!isRecord(body)) {
		return json({ error: 'Invalid payload' }, { status: 400, headers: NO_STORE });
	}
	const id = Number(body.id);
	const status = body.status;
	const validStatus: ApplicationStatus | null =
		status === 'pending' || status === 'approved' || status === 'rejected' ? status : null;
	if (!Number.isInteger(id) || id <= 0 || !validStatus) {
		return json({ error: 'Invalid id or status' }, { status: 400, headers: NO_STORE });
	}
	const existing = await getApplicationById(id);
	if (!existing) {
		return json({ error: 'Application not found' }, { status: 404, headers: NO_STORE });
	}
	const updated = await updateApplicationStatus(id, validStatus);
	if (!updated) {
		return json({ error: 'Application not found' }, { status: 404, headers: NO_STORE });
	}

	const settings = await getApplicationSettings().catch(() => ({
		developer: false,
		moderator: true,
		media: true
	}));
	const dispatch = await dispatchApplicationDecision(existing, validStatus, settings, fetch);

	return json({ ok: true, ...dispatch }, { headers: NO_STORE });
};

export const DELETE: RequestHandler = async ({ cookies, request }) => {
	const staff = await getSessionStaff(cookies);
	if (!staff) {
		return json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
	}
	const body: unknown = await request.json().catch(() => null);
	if (!isRecord(body)) {
		return json({ error: 'Invalid payload' }, { status: 400, headers: NO_STORE });
	}
	const id = Number(body.id);
	if (!Number.isInteger(id) || id <= 0) {
		return json({ error: 'Invalid id' }, { status: 400, headers: NO_STORE });
	}
	const deleted = await deleteApplication(id);
	if (!deleted) {
		return json({ error: 'Application not found' }, { status: 404, headers: NO_STORE });
	}
	return json({ ok: true }, { headers: NO_STORE });
};
