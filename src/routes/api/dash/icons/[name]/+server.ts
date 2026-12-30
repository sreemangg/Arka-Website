import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getSessionStaff } from '../../../../../lib/server/db';
import { DASH_ICONS } from '../../../../../lib/server/dashIcons';

export const GET: RequestHandler = async ({ cookies, params }) => {
	const staff = await getSessionStaff(cookies);
	if (!staff) {
		error(401, 'Unauthorized');
	}
	const name = params.name ?? '';
	const svg = DASH_ICONS[name];
	if (!svg) {
		error(404, 'Not found');
	}
	return new Response(svg, {
		headers: {
			'Content-Type': 'image/svg+xml; charset=utf-8',
			'Cache-Control': 'private, max-age=3600',
			'X-Content-Type-Options': 'nosniff'
		}
	});
};
