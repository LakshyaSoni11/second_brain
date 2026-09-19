import { NextFunction, Request, Response } from "express";
import { cacheDel, cacheGet, cacheSet } from "../config/redis";
import { AuthRequest } from "./authMiddleware";


interface CacheOptions {
    ttlSeconds: number;
    keyPrefix: string;
}


export const cacheMiddleware = (options: CacheOptions) => {
    return async (req: Request, res: Response, nxt: NextFunction): Promise<void> => {
        // Only cache GET requests
        if (req.method !== "GET") {
            nxt();
            return;
        }

        const authedReq = req as AuthRequest;
        const cacheKey = `${options.keyPrefix}:${authedReq.userId || "anon"}:${req.originalUrl}`;

        try {
            const cached = await cacheGet(cacheKey);
            if (cached) {
                res.setHeader("X-Cache", "HIT");
                res.status(200).json(JSON.parse(cached));
                return;
            }
        } catch (error) {
            // Cache miss or corrupt entry — fall through to the handler
        }

        const originalJson = res.json.bind(res);
        res.json = ((body: unknown) => {
            // Cache the response only after the handler has written it successfully
            if (res.statusCode < 400 && options.ttlSeconds > 0) {
                cacheSet(cacheKey, JSON.stringify(body), options.ttlSeconds).catch(() => {});
            }
            res.setHeader("X-Cache", "MISS");
            return originalJson(body);
        }) as Response["json"];
        nxt();
    };
};

export const invalidateCache = async (pattern: string): Promise<void> => {
    await cacheDel(pattern);
};