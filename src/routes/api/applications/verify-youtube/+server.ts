import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getApplicationSettings,
	hasMediaApplicationForYoutube,
	isDatabaseConfigured
} from '../../../../lib/server/db';
import { checkRateLimit } from '../../../../lib/server/rateLimit';
import {
	parseYoutubeChannelUrl,
	verifyYoutubeChannelPublic
} from '../../../../lib/server/youtube';

const NO_STORE = { 'Cache-Control': 'no-store' };

export const POST: RequestHandler = async ({ fetch, getClientAddress, request }) => {
	if (!checkRateLimit(`yt-verify:${getClientAddress()}`, 12, 60_000)) {
		return json(
			{ error: 'Too many verification requests. Please wait a minute.' },
			{ status: 429, headers: NO_STORE }
		);
	}
	if (!isDatabaseConfigured()) {
		return json({ error: 'Database is not configured.' }, { status: 503, headers: NO_STORE });
	}

	const settings = await getApplicationSettings().catch(() => ({
		developer: true,
		moderator: true,
		media: true
	}));
	if (!settings.media) {
		return json({ error: 'Media applications are currently closed.' }, { status: 403, headers: NO_STORE });
	}

	const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
	if (!body) {
		return json({ error: 'Invalid request.' }, { status: 400, headers: NO_STORE });
	}

	const youtubeUrl = typeof body.youtubeUrl === 'string' ? body.youtubeUrl.trim() : '';
	const parsed = parseYoutubeChannelUrl(youtubeUrl);
	if (!parsed) {
		return json(
			{ error: 'Only YouTube channel URLs (e.g. https://youtube.com/@yourchannel) are accepted.' },
			{ status: 400, headers: NO_STORE }
		);
	}

	const alreadyApplied = await hasMediaApplicationForYoutube(parsed.youtubeKey);
	const result = await verifyYoutubeChannelPublic(youtubeUrl, alreadyApplied, fetch);
	if (!result.ok || !result.checks) {
		return json(
			{ error: result.error ?? 'Invalid YouTube channel.' },
			{ status: 400, headers: NO_STORE }
		);
	}

	const eligible = result.checks.every((c) => c.met);

	return json(
		{
			eligible,
			normalizedUrl: result.normalizedUrl,
			youtubeKey: result.youtubeKey,
			channelTitle: result.channelTitle || '',
			detectedSubscribers: result.detectedSubscribers ?? null,
			detectedAvgViews: result.detectedAvgViews ?? null,
			checks: result.checks
		},
		{ headers: NO_STORE }
	);
};
