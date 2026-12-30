import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { fetchDiscordServer, type DiscordServerInfo } from '../../../lib/discord';

let cachedServer: { data: DiscordServerInfo; fetchedAt: number } | null = null;
const CACHE_TTL_MS = 15_000;

export const GET: RequestHandler = async ({ fetch }) => {
	const now = Date.now();
	if (cachedServer && now - cachedServer.fetchedAt < CACHE_TTL_MS) {
		return json(cachedServer.data, { headers: { 'Cache-Control': 'no-store' } });
	}

	const server = await fetchDiscordServer(fetch);
	if (server) {
		cachedServer = { data: server, fetchedAt: now };
		return json(server, { headers: { 'Cache-Control': 'no-store' } });
	}

	if (cachedServer) {
		return json(cachedServer.data, { headers: { 'Cache-Control': 'no-store' } });
	}

	return json({ error: 'Unavailable' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
};
