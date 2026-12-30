export type ModStatsRange = 'all' | '24h' | '7d' | '30d' | 'custom';
export type AnalyticsInterval = 'hourly' | 'daily' | 'weekly' | 'monthly';

export function formatShortDate(iso: string): string {
	if (!iso) return '—';
	const d = new Date(iso);
	return Number.isNaN(d.getTime())
		? '—'
		: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function readErrorMessage(body: unknown, fallback: string): string {
	if (
		typeof body === 'object' &&
		body !== null &&
		typeof (body as Record<string, unknown>).error === 'string'
	) {
		return String((body as Record<string, unknown>).error);
	}
	return fallback;
}

export function downloadJson(filename: string, payload: unknown): void {
	const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	a.click();
	URL.revokeObjectURL(url);
}
