import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { getEnv } from './env';

const TOKEN_PREFIX = 'v1';

function readSecretEnv(key: string): string {
	return getEnv(key);
}

function deriveAesKey(): Buffer {
	const baseSecret =
		readSecretEnv('BOT_TOKEN_ENCRYPTION_KEY') ||
		readSecretEnv('DASH_SESSION_SECRET') ||
		readSecretEnv('DISCORD_CLIENT_SECRET') ||
		readSecretEnv('DATABASE_URL') ||
		'';
	if (!baseSecret) {
		throw new Error('Missing server secret for bot token encryption.');
	}
	return createHash('sha256')
		.update(`arkasmp:bot-token:aes-256-gcm:v1:${baseSecret}`, 'utf8')
		.digest();
}

/**
 * Encrypts a sensitive secret (such as a Discord bot token) using AES-256-GCM.
 */
export function encryptSecret(plaintext: string): string {
	const clean = plaintext.trim();
	if (!clean) return '';
	const key = deriveAesKey();
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', key, iv);
	const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
	const tag = cipher.getAuthTag();
	return `${TOKEN_PREFIX}:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypts an AES-256-GCM encrypted secret. Returns empty string on invalid or tampered payloads.
 */
export function decryptSecret(payload: string): string {
	const trimmed = payload.trim();
	if (!trimmed) return '';
	const parts = trimmed.split(':');
	if (parts.length !== 4 || parts[0] !== TOKEN_PREFIX) return '';
	try {
		const key = deriveAesKey();
		const iv = Buffer.from(parts[1], 'base64');
		const tag = Buffer.from(parts[2], 'base64');
		const ciphertext = Buffer.from(parts[3], 'base64');
		if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
			return '';
		}
		const decipher = createDecipheriv('aes-256-gcm', key, iv);
		decipher.setAuthTag(tag);
		const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
		return decrypted.toString('utf8').trim();
	} catch {
		return '';
	}
}
