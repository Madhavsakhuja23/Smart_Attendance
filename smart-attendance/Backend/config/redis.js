const { Redis } = require("@upstash/redis");

let redisClient = null;

const initRedis = () => {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;

    if (!url || !token) {
        console.warn("[Redis] UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN is missing. Using in-memory fallback.");
        return null;
    }

    try {
        redisClient = new Redis({
            url: url.trim(),
            token: token.trim()
        });
        return redisClient;
    } catch (err) {
        console.error("[Redis] Failed to initialize Upstash client:", err.message);
        return null;
    }
};

const getRedisClient = () => {
    if (!redisClient) {
        return initRedis();
    }
    return redisClient;
};

// In-memory fallback map if Redis is temporarily unreachable or misconfigured
const memoryCache = new Map();

/**
 * Get configured cache TTL in seconds from environment variables.
 * Supports:
 * - REDIS_CACHE_TTL_DAYS (e.g., 7 for 7 days)
 * - REDIS_CACHE_TTL_HOURS (e.g., 24 for 24 hours, 2 for 2 hours)
 * Default fallback: 24 hours (86,400 seconds)
 */
const getTtlSeconds = () => {
    if (process.env.REDIS_CACHE_TTL_DAYS) {
        const days = parseFloat(process.env.REDIS_CACHE_TTL_DAYS);
        if (!isNaN(days) && days > 0) return Math.round(days * 24 * 3600);
    }
    if (process.env.REDIS_CACHE_TTL_HOURS) {
        const hours = parseFloat(process.env.REDIS_CACHE_TTL_HOURS);
        if (!isNaN(hours) && hours > 0) return Math.round(hours * 3600);
    }
    return 24 * 3600; // default 24 hours (1 day)
};

/**
 * Retrieve cached JSON data by key.
 * Tries Upstash Redis first; falls back to local in-memory cache.
 */
const getCachedData = async (key) => {
    if (!key) return null;

    try {
        const client = getRedisClient();
        if (client) {
            const raw = await client.get(key);
            if (raw !== null && raw !== undefined) {
                return typeof raw === "string" ? JSON.parse(raw) : raw;
            }
        }
    } catch (err) {
        console.warn(`[Redis] getCachedData error for "${key}":`, err.message);
    }

    // Fallback to in-memory cache
    const item = memoryCache.get(key);
    if (item) {
        if (item.expiresAt > Date.now()) {
            return item.data;
        }
        memoryCache.delete(key);
    }

    return null;
};

/**
 * Set cached JSON data by key with a TTL in seconds.
 * Defaults to the configured environment variable (or 24 hours).
 */
const setCachedData = async (key, value, ttlSeconds = getTtlSeconds()) => {
    if (!key || value === undefined) return false;

    // Keep in-memory cache updated as instant fallback
    memoryCache.set(key, {
        data: value,
        expiresAt: Date.now() + ttlSeconds * 1000
    });

    try {
        const client = getRedisClient();
        if (client) {
            const serialized = typeof value === "string" ? value : JSON.stringify(value);
            await client.set(key, serialized, { ex: ttlSeconds });
            return true;
        }
    } catch (err) {
        console.warn(`[Redis] setCachedData error for "${key}":`, err.message);
    }

    return false;
};

/**
 * Delete cached data by key.
 */
const delCachedData = async (key) => {
    if (!key) return false;

    memoryCache.delete(key);

    try {
        const client = getRedisClient();
        if (client) {
            await client.del(key);
            return true;
        }
    } catch (err) {
        console.warn(`[Redis] delCachedData error for "${key}":`, err.message);
    }

    return false;
};

module.exports = {
    getRedisClient,
    getTtlSeconds,
    getCachedData,
    setCachedData,
    delCachedData
};

