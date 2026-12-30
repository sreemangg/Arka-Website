import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

const VALID_TABS = new Set([
	'applications',
	'scheduled',
	'autopublish',
	'modstats',
	'analytics'
]);

export const load: PageServerLoad = async ({ params }) => {
	if (!VALID_TABS.has(params.tab)) {
		redirect(302, '/dash/applications');
	}
	return {
		tab: params.tab as
			| 'applications'
			| 'scheduled'
			| 'autopublish'
			| 'modstats'
			| 'analytics'
	};
};
