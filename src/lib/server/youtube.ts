export interface ParsedYoutubeChannel {
	readonly normalizedUrl: string;
	readonly youtubeKey: string;
}

export interface YoutubeRequirementCheck {
	readonly id: 'platform' | 'subscribers' | 'long_videos' | 'views' | 'unique';
	readonly label: string;
	readonly met: boolean;
	readonly detail: string;
}

export interface YoutubeCheckResult {
	readonly ok: boolean;
	readonly error?: string;
	readonly normalizedUrl?: string;
	readonly youtubeKey?: string;
	readonly channelTitle?: string;
	readonly detectedSubscribers?: number | null;
	readonly detectedAvgViews?: number | null;
	readonly detectedLongVideos?: number | null;
	readonly checks?: YoutubeRequirementCheck[];
}

const MIN_SUBSCRIBERS = 500;
const MIN_AVG_VIEWS = 250;
const MIN_LONG_VIDEOS = 3;

const BROWSER_HEADERS = {
	'User-Agent':
		'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
	'Accept-Language': 'en-US,en;q=0.9'
};

/**
 * Accepts only official YouTube channel URLs (@handle, /channel/UC..., /c/..., /user/...)
 * and rejects all other platforms (Twitch, TikTok, Kick, etc.).
 */
export function parseYoutubeChannelUrl(rawUrl: string): ParsedYoutubeChannel | null {
	const trimmed = rawUrl.trim();
	if (!trimmed) return null;

	let parsed: URL;
	try {
		parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
	} catch {
		return null;
	}

	const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
	if (host !== 'youtube.com') {
		return null;
	}

	const segments = parsed.pathname.split('/').filter(Boolean);
	if (segments.length === 0) return null;

	const first = segments[0];
	if (first.startsWith('@') && first.length >= 3) {
		const handle = first.toLowerCase();
		return {
			normalizedUrl: `https://www.youtube.com/${first}`,
			youtubeKey: handle
		};
	}

	if ((first === 'channel' || first === 'c' || first === 'user') && segments[1]) {
		const id = segments[1];
		return {
			normalizedUrl: `https://www.youtube.com/${first}/${id}`,
			youtubeKey: `${first}:${id.toLowerCase()}`
		};
	}

	return null;
}

function parseCompactCount(raw: string): number | null {
	const cleaned = raw.trim().toUpperCase().replace(/,/g, '');
	const match = cleaned.match(/^(\d+(?:\.\d+)?)\s*([KMB])?$/);
	if (!match) return null;
	const num = Number(match[1]);
	if (!Number.isFinite(num)) return null;
	const suffix = match[2];
	const mult = suffix === 'K' ? 1_000 : suffix === 'M' ? 1_000_000 : suffix === 'B' ? 1_000_000_000 : 1;
	return Math.round(num * mult);
}

function extractRecentAvgViews(html: string): number | null {
	const matches = [...html.matchAll(/"viewCountText":\{"simpleText":"([\d.,]+\s*[KMB]?)\s+views?"\}/gi)];
	if (matches.length === 0) return null;
	const counts: number[] = [];
	for (const m of matches.slice(0, 10)) {
		const parsed = parseCompactCount(m[1]);
		if (parsed !== null) counts.push(parsed);
	}
	if (counts.length === 0) return null;
	const total = counts.reduce((sum, n) => sum + n, 0);
	return Math.round(total / counts.length);
}

function extractLongVideoCount(videosHtml: string): number | null {
	const matches = videosHtml.match(/"videoRenderer":\{"videoId":"/g);
	if (!matches) return null;
	return matches.length;
}

export async function verifyYoutubeChannelPublic(
	rawUrl: string,
	alreadyApplied: boolean,
	fetchFn: typeof fetch = fetch
): Promise<YoutubeCheckResult> {
	const parsed = parseYoutubeChannelUrl(rawUrl);
	if (!parsed) {
		return {
			ok: false,
			error: 'Only YouTube channel URLs (e.g. https://youtube.com/@yourchannel) are accepted.'
		};
	}

	let channelTitle = '';
	let detectedSubscribers: number | null = null;
	let detectedAvgViews: number | null = null;
	let detectedLongVideos: number | null = null;

	try {
		const [aboutRes, videosRes] = await Promise.all([
			fetchFn(`${parsed.normalizedUrl}/about`, {
				headers: BROWSER_HEADERS,
				signal: AbortSignal.timeout(8000)
			}),
			fetchFn(`${parsed.normalizedUrl}/videos`, {
				headers: BROWSER_HEADERS,
				signal: AbortSignal.timeout(8000)
			}).catch(() => null)
		]);

		if (aboutRes.status === 404) {
			return {
				ok: false,
				error: 'YouTube channel not found. Check the URL and try again.'
			};
		}

		if (aboutRes.ok) {
			const html = await aboutRes.text();
			const titleMatch = html.match(/<meta property="og:title" content="([^"]+)"/i);
			if (titleMatch?.[1]) {
				channelTitle = titleMatch[1].trim();
			}
			const subMatch = html.match(/([\d.,]+\s*[KMB]?)\s+subscribers/i);
			if (subMatch?.[1]) {
				detectedSubscribers = parseCompactCount(subMatch[1]);
			}
		}

		if (videosRes?.ok) {
			const videosHtml = await videosRes.text();
			detectedAvgViews = extractRecentAvgViews(videosHtml);
			detectedLongVideos = extractLongVideoCount(videosHtml);
		}
	} catch {
		return {
			ok: false,
			error: 'Could not reach YouTube to verify this channel. Please try again.'
		};
	}

	const subsMet = detectedSubscribers !== null && detectedSubscribers >= MIN_SUBSCRIBERS;
	const longVideosMet =
		detectedLongVideos !== null && detectedLongVideos >= MIN_LONG_VIDEOS;
	const viewsMet = detectedAvgViews !== null && detectedAvgViews >= MIN_AVG_VIEWS;
	const uniqueMet = !alreadyApplied;

	const checks: YoutubeRequirementCheck[] = [
		{
			id: 'platform',
			label: 'YouTube Channel',
			met: true,
			detail: channelTitle ? `Verified: ${channelTitle}` : 'Valid YouTube channel link'
		},
		{
			id: 'subscribers',
			label: 'Subscribers',
			met: subsMet,
			detail:
				detectedSubscribers !== null
					? subsMet
						? `${detectedSubscribers.toLocaleString()} subscribers (meets ${MIN_SUBSCRIBERS}+ requirement)`
						: `${detectedSubscribers.toLocaleString()} / ${MIN_SUBSCRIBERS} subscribers — need ${(MIN_SUBSCRIBERS - detectedSubscribers).toLocaleString()} more`
					: `Could not verify ${MIN_SUBSCRIBERS}+ public subscribers (make subscriber count public)`
		},
		{
			id: 'long_videos',
			label: 'Long Videos Uploaded',
			met: longVideosMet,
			detail:
				detectedLongVideos !== null
					? longVideosMet
						? `${detectedLongVideos}+ long videos found (meets ${MIN_LONG_VIDEOS}+ requirement)`
						: `${detectedLongVideos} / ${MIN_LONG_VIDEOS} long videos — upload ${MIN_LONG_VIDEOS - detectedLongVideos} more long video(s)`
					: `Could not verify ${MIN_LONG_VIDEOS}+ public long videos on your channel`
		},
		{
			id: 'views',
			label: 'Recent Video Views',
			met: viewsMet,
			detail:
				detectedAvgViews !== null
					? viewsMet
						? `${detectedAvgViews.toLocaleString()} avg views (meets ${MIN_AVG_VIEWS}+ requirement)`
						: `${detectedAvgViews.toLocaleString()} / ${MIN_AVG_VIEWS} avg views — grow recent video views to ${MIN_AVG_VIEWS}+`
					: `Could not verify ${MIN_AVG_VIEWS}+ average views on recent public videos`
		},
		{
			id: 'unique',
			label: 'One-Time YouTube Application',
			met: uniqueMet,
			detail: uniqueMet
				? 'Channel has not been used to apply before'
				: 'This YouTube channel has already been used for a Media application'
		}
	];

	return {
		ok: true,
		normalizedUrl: parsed.normalizedUrl,
		youtubeKey: parsed.youtubeKey,
		channelTitle,
		detectedSubscribers,
		detectedAvgViews,
		detectedLongVideos,
		checks
	};
}
