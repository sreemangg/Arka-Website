import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { getEnv } from './env';

export const SESSION_COOKIE_NAME = 'arkasmp_dash_session';
export const OAUTH_STATE_COOKIE = 'arkasmp_oauth_state';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const OAUTH_STATE_TTL_S = 10 * 60;

export type StaffRole = 'staff' | 'admin';

export interface SessionPayload {
	readonly discordId: string;
	readonly username: string;
	readonly role: StaffRole;
	readonly exp: number;
}

function getSigningSecret(): string {
	const raw = getEnv('DASH_SESSION_SECRET') || getEnv('DATABASE_URL');
	if (!raw) {
		throw new Error('Missing DASH_SESSION_SECRET for session signing.');
	}
	return createHmac('sha256', 'arkasmp-dash-v2').update(raw).digest('hex');
}

export function createOAuthState(): string {
	return randomBytes(24).toString('base64url');
}

export function setOAuthStateCookie(cookies: Cookies, state: string): void {
	cookies.set(OAUTH_STATE_COOKIE, state, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: import.meta.env.PROD,
		maxAge: OAUTH_STATE_TTL_S
	});
}

export function consumeOAuthStateCookie(cookies: Cookies): string | null {
	const state = cookies.get(OAUTH_STATE_COOKIE) ?? null;
	cookies.delete(OAUTH_STATE_COOKIE, { path: '/' });
	return state;
}

export function signSession(payload: Omit<SessionPayload, 'exp'>): string {
	const fullPayload: SessionPayload = {
		...payload,
		exp: Date.now() + SESSION_TTL_MS
	};
	const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
	const sig = createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
	return `${encoded}.${sig}`;
}

export function readSessionCookie(cookies: Cookies): SessionPayload | null {
	const token = cookies.get(SESSION_COOKIE_NAME);
	if (!token) {
		return null;
	}
	const parts = token.split('.');
	if (parts.length !== 2) {
		return null;
	}
	const [encoded, sig] = parts;
	if (!encoded || !sig) {
		return null;
	}

	const expectedSig = createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
	const sigBuf = Buffer.from(sig);
	const expectedBuf = Buffer.from(expectedSig);
	if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
		return null;
	}

	try {
		const parsed: unknown = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
		if (typeof parsed !== 'object' || parsed === null) {
			return null;
		}
		const obj = parsed as Record<string, unknown>;
		if (
			typeof obj.discordId !== 'string' ||
			typeof obj.username !== 'string' ||
			(obj.role !== 'staff' && obj.role !== 'admin') ||
			typeof obj.exp !== 'number'
		) {
			return null;
		}
		if (Date.now() > obj.exp) {
			return null;
		}
		return {
			discordId: obj.discordId,
			username: obj.username,
			role: obj.role,
			exp: obj.exp
		};
	} catch {
		return null;
	}
}

export function setSessionCookie(cookies: Cookies, token: string): void {
	cookies.set(SESSION_COOKIE_NAME, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: import.meta.env.PROD,
		maxAge: Math.floor(SESSION_TTL_MS / 1000)
	});
}

export function clearSessionCookie(cookies: Cookies): void {
	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}
