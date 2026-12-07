import { MemoryStore } from "express-rate-limit";
import type { ClientRateLimitInfo, Options, Store } from "express-rate-limit";
import { getRedis } from "./redis";

// INCR the key and only set the window expiry on the first hit, so the window
// is fixed (calculated from the first request), not rolling.
const INCR_WITH_TTL_SCRIPT = `
    local current = redis.call('INCR', KEYS[1])
    if current == 1 then
        redis.call('PEXPIRE', KEYS[1], tonumber(ARGV[1]))
    end
    return current
`;

/**
 * Rate-limit store that fronts Redis but transparently falls back to an in-memory
 * store whenever Redis is not connected or a command fails. This keeps the API
 * fully functional on machines without Redis (local dev), while sharing limits
 * across instances in production once Redis is ready.
 */
export class ResilientStore implements Store {
    public readonly prefix: string;
    private readonly memory = new MemoryStore();
    private windowMs = 0;

    constructor(prefix = "rl:") {
        this.prefix = prefix;
    }

    public init(options: Options): void {
        this.windowMs = options.windowMs;
        this.memory.init(options);
    }

    public async increment(key: string): Promise<ClientRateLimitInfo> {
        const redis = getRedis();
        if (redis && redis.status === "ready") {
            try {
                const hits = (await redis.eval(INCR_WITH_TTL_SCRIPT, 1, this.prefix + key, this.windowMs)) as number;
                return { totalHits: hits, resetTime: new Date(Date.now() + this.windowMs) };
            } catch {
                // Redis hiccup — fall back to in-memory for this request
            }
        }
        return this.memory.increment(key);
    }

    public async decrement(key: string): Promise<void> {
        await this.memory.decrement(key);
    }

    public async resetKey(key: string): Promise<void> {
        await this.memory.resetKey(key);
        const redis = getRedis();
        if (redis && redis.status === "ready") {
            try {
                await redis.del(this.prefix + key);
            } catch {
                // ignore
            }
        }
    }
}