const BUCKETS = new Map<string, number[]>();

/**
 * Simple sliding-window rate limiter per IP + route key.
 * Returns true if the request is allowed, false if rate-limited.
 */
export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
	const now = Date.now();
	const cutoff = now - windowMs;
	const timestamps = (BUCKETS.get(key) ?? []).filter((t) => t > cutoff);
	if (timestamps.length >= maxRequests) {
		BUCKETS.set(key, timestamps);
		return false;
	}
	timestamps.push(now);
	BUCKETS.set(key, timestamps);
	if (BUCKETS.size > 2000) {
		for (const [k, list] of BUCKETS.entries()) {
			if (list.every((t) => t <= cutoff)) BUCKETS.delete(k);
		}
	}
	return true;
}
