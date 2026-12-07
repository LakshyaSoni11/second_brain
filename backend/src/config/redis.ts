import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
const RETRY_DELAY_MS = 30_000;

let redis: Redis | null = null;
let retryTimer: NodeJS.Timeout | null = null;

export const getRedis = (): Redis | null => redis;

// ioredis emits AggregateErrors with an empty top-level message; pull the first
// underlying error so logs stay one short line instead of a full object dump.
const shortError = (err: unknown): string => {
    const agg = err as AggregateError;
    if (Array.isArray(agg?.errors) && agg.errors.length > 0) {
        return (agg.errors[0] as Error)?.message || "connection error";
    }
    return (err as Error)?.message || "connection error";
};

const scheduleRetry = (): void => {
    if (retryTimer) return; // only ever one pending reconnect attempt
    retryTimer = setTimeout(() => {
        retryTimer = null;
        void connectRedis();
    }, RETRY_DELAY_MS);
};

export const connectRedis = async (): Promise<void> => {
    if (redis && redis.status === "ready") return;
    try {
        const client = new Redis(REDIS_URL, {
            maxRetriesPerRequest: 3,
            // Give up on each attempt fast so failed attempts stay quiet and
            // short; recovery is handled by the periodic retry below.
            retryStrategy(times: number) {
                if (times > 1) return null;
                return 100;
            },
            lazyConnect: true,
            enableReadyCheck: true,
            connectTimeout: 5000,
        });
        redis = client;

        // Attach handlers before connect() so connection failures are handled,
        // not reported as unhandled error events.
        client.on("error", (err) => {
            if (redis === client) {
                console.log("Redis:", shortError(err));
            }
        });
        client.on("reconnecting", (delay: number) => {
            if (redis === client) {
                console.log(`Redis reconnecting in ${delay}ms...`);
            }
        });
        client.on("ready", () => {
            console.log("Redis ready.");
        });
        client.on("end", () => {
            if (redis === client) {
                console.log("Redis connection closed.");
                redis = null;
                scheduleRetry();
            }
        });

        await client.connect();
        console.log("Redis connected", REDIS_URL);
    } catch (error) {
        if (redis?.status === "ready") {
            // A newer attempt succeeded while this one was failing; keep it.
            return;
        }
        console.log("Redis connect failed:", shortError(error));
        redis = null;
        scheduleRetry();
    }
};

export const disconnectRedis = async (): Promise<void> => {
    if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
    }
    if (redis && redis.status !== "end") {
        try {
            await redis.quit();
        } catch (error) {
            console.log("Redis disconnect failed:", error);
        }
        redis = null;
        console.log("Redis disconnected");
    }
};

const readyClient = (): Redis | null => (redis && redis.status === "ready" ? redis : null);

export const cacheGet = async (key: string): Promise<string | null> => {
    const client = readyClient();
    if (!client) return null;
    try {
        return await client.get(key);
    } catch (error) {
        console.log("Cache get failed", error);
        return null;
    }
};

export const cacheSet = async (key: string, value: string, ttl: number): Promise<void> => {
    const client = readyClient();
    if (!client) return;
    try {
        await client.set(key, value, "EX", ttl);
    } catch (error) {
        console.log("Cache set failed", error);
    }
};

export const cacheDel = async (pattern: string): Promise<void> => {
    const client = readyClient();
    if (!client) return;
    try {
        const keys = await client.keys(pattern);
        if (keys.length > 0) {
            await client.del(...keys);
            console.log(`Deleted ${keys.length} keys matching pattern: ${pattern}`);
        }
    } catch (error) {
        console.log("Cache del failed", error);
    }
};