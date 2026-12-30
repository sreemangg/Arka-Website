import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	getApplicationSettings,
	getSessionStaff,
	isDatabaseConfigured,
	saveApplicationSettings
} from '../../../../lib/server/db';

const NO_STORE = { 'Cache-Control': 'no-store' };

export const GET: RequestHandler = async () => {
	if (!isDatabaseConfigured()) {
		return json(
			{ settings: { developer: false, moderator: true, media: true } },
			{ headers: NO_STORE }
		);
	}
	const raw = await getApplicationSettings().catch(() => ({
		developer: false,
		moderator: true,
		media: true
	}));
	return json(
		{
			settings: {
				developer: raw.developer,
				moderator: raw.moderator,
				media: raw.media
			}
		},
		{ headers: NO_STORE }
	);
};

export const PUT: RequestHandler = async ({ cookies, request }) => {
	const staff = await getSessionStaff(cookies);
	if (!staff) {
		return json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
	}
	if (!isDatabaseConfigured()) {
		return json({ error: 'Database is not configured.' }, { status: 503, headers: NO_STORE });
	}

	const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
	if (!body) {
		return json({ error: 'Invalid payload.' }, { status: 400, headers: NO_STORE });
	}

	const settings = await saveApplicationSettings({
		developer: body.developer !== false,
		moderator: body.moderator !== false,
		media: body.media !== false,
		developerRoleId: typeof body.developerRoleId === 'string' ? body.developerRoleId : undefined,
		moderatorRoleId: typeof body.moderatorRoleId === 'string' ? body.moderatorRoleId : undefined,
		mediaRoleId: typeof body.mediaRoleId === 'string' ? body.mediaRoleId : undefined
	});

	return json({ settings }, { headers: NO_STORE });
};
