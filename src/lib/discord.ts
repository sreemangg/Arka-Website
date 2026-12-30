export interface DiscordBotInfo {
	readonly id: string;
	readonly ownerId?: string;
	readonly name: string;
	readonly username: string;
	readonly applicationName: string;
	readonly bio: string;
	readonly avatarUrl: string | null;
	readonly bannerUrl: string | null;
	readonly verified: boolean;
	readonly tokenConfigured?: boolean;
	readonly botConnected: boolean;
	readonly serverCount: number;
	readonly intents: {
		readonly messageContent: boolean;
		readonly serverMembers: boolean;
		readonly presence: boolean;
	};
}

export interface DiscordServerInfo {
	readonly guildId: string;
	readonly name: string;
	readonly description: string | null;
	readonly avatarUrl: string | null;
	readonly bannerUrl: string | null;
	readonly onlineCount: number;
	readonly memberCount: number;
	readonly boostCount: number;
	readonly boostTier: number;
	readonly verificationLevel: number;
	readonly features: readonly string[];
	readonly verified: boolean;
	readonly inviteUrl: string;
}

const INVITE_CODE = 'XVtNDX3Hb2';
const INVITE_API_URL = `https://discord.com/api/v10/invites/${INVITE_CODE}?with_counts=true&with_expiration=true`;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

export function isDiscordServerInfo(value: unknown): value is DiscordServerInfo {
	if (!isRecord(value)) {
		return false;
	}
	return (
		typeof value.guildId === 'string' &&
		typeof value.name === 'string' &&
		(typeof value.description === 'string' || value.description === null) &&
		(typeof value.avatarUrl === 'string' || value.avatarUrl === null) &&
		(typeof value.bannerUrl === 'string' || value.bannerUrl === null) &&
		typeof value.onlineCount === 'number' &&
		typeof value.memberCount === 'number' &&
		typeof value.boostCount === 'number' &&
		typeof value.boostTier === 'number' &&
		typeof value.verificationLevel === 'number' &&
		Array.isArray(value.features) &&
		typeof value.verified === 'boolean' &&
		typeof value.inviteUrl === 'string'
	);
}

function cdnAssetUrl(
	folder: 'icons' | 'banners' | 'splashes',
	guildId: string,
	hash: string,
	size: number
): string {
	const ext = hash.startsWith('a_') ? 'gif' : 'webp';
	return `https://cdn.discordapp.com/${folder}/${guildId}/${hash}.${ext}?size=${size}`;
}

export async function fetchDiscordServer(
	fetchFn: typeof fetch
): Promise<DiscordServerInfo | null> {
	try {
		const init: RequestInit = {
			cache: 'no-store',
			headers: { Accept: 'application/json' }
		};
		let response: Response;
		try {
			response = await fetchFn(INVITE_API_URL, init);
		} catch {
			response = await fetchFn(INVITE_API_URL, init);
		}
		if (!response.ok) {
			return null;
		}

		const data: unknown = await response.json();
		if (!isRecord(data) || !isRecord(data.guild)) {
			return null;
		}

		const guild = data.guild;
		if (typeof guild.id !== 'string' || typeof guild.name !== 'string') {
			return null;
		}

		const profile = isRecord(data.profile) ? data.profile : null;
		const icon = typeof guild.icon === 'string' ? guild.icon : null;
		const banner = typeof guild.banner === 'string' ? guild.banner : null;
		const splash = typeof guild.splash === 'string' ? guild.splash : null;
		const features = Array.isArray(guild.features)
			? guild.features.filter((f): f is string => typeof f === 'string')
			: [];

		const bannerHash = banner ?? splash;
		const onlineCount =
			typeof data.approximate_presence_count === 'number'
				? data.approximate_presence_count
				: typeof profile?.online_count === 'number'
					? profile.online_count
					: 0;
		const memberCount =
			typeof data.approximate_member_count === 'number'
				? data.approximate_member_count
				: typeof profile?.member_count === 'number'
					? profile.member_count
					: 0;
		const description =
			typeof guild.description === 'string'
				? guild.description
				: typeof profile?.description === 'string'
					? profile.description
					: null;
		const code = typeof data.code === 'string' && data.code ? data.code : INVITE_CODE;
		const boostCount =
			typeof guild.premium_subscription_count === 'number'
				? guild.premium_subscription_count
				: 0;
		const boostTier = typeof guild.premium_tier === 'number' ? guild.premium_tier : 0;
		const verificationLevel =
			typeof guild.verification_level === 'number' ? guild.verification_level : 0;

		return {
			guildId: guild.id,
			name: guild.name,
			description,
			avatarUrl: icon ? cdnAssetUrl('icons', guild.id, icon, 256) : null,
			bannerUrl: bannerHash
				? cdnAssetUrl(banner ? 'banners' : 'splashes', guild.id, bannerHash, 1024)
				: null,
			onlineCount,
			memberCount,
			boostCount,
			boostTier,
			verificationLevel,
			features,
			verified:
				features.includes('VERIFIED') ||
				features.includes('PARTNERED') ||
				features.includes('COMMUNITY'),
			inviteUrl: `https://discord.gg/${code}`
		};
	} catch {
		return null;
	}
}
