import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { fetchDiscordServer } from '../../../../lib/discord';
import { readBotToken, resolveBotGuildId } from '../../../../lib/server/bot';
import {
	getSessionStaff,
	listServerSnapshots,
	recordServerSnapshot
} from '../../../../lib/server/db';
import { fetchGuildTelemetry } from '../../../../lib/server/telemetry';

export const GET: RequestHandler = async ({ cookies, fetch, url }) => {
	try {
		const staff = await getSessionStaff(cookies);
		if (!staff) {
			return json({ error: 'Unauthorized' }, { status: 401 });
		}

		const daysParam = Number(url.searchParams.get('days') ?? 28);
		const days = Number.isFinite(daysParam) && daysParam > 0 ? daysParam : 28;

		const discord = await fetchDiscordServer(fetch);
		const botToken = await readBotToken();
		const guildId = discord?.guildId || (await resolveBotGuildId(botToken, fetch));
		if (discord) {
			await recordServerSnapshot(
				discord.guildId,
				discord.memberCount,
				discord.onlineCount,
				discord.boostCount
			).catch(() => undefined);
		}

		const [snapshots, telemetry] = await Promise.all([
			listServerSnapshots(days).catch(() => []),
			guildId ? fetchGuildTelemetry(guildId, fetch).catch(() => null) : Promise.resolve(null)
		]);

		return json(
			{ discord, snapshots, telemetry },
			{ headers: { 'Cache-Control': 'no-store' } }
		);
	} catch {
		return json({ error: 'Failed to load analytics.' }, { status: 500 });
	}
};
