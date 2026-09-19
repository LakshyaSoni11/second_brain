import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";
import morgan from "morgan";
import mongoose from "mongoose";
import { randomUUID } from "crypto";
import { connectDB } from "./config/db";
import { env } from "./config/env";
import authRoutes from "./routes/authRoutes";
import contentRoutes from "./routes/contentRoutes";
import shareRoutes from "./routes/shareRoutes";
import aiRoutes from "./routes/aiRoutes";
import agentRoutes from "./routes/agentRoutes";
import tagRoutes from "./routes/tagRoutes";
import userRoutes from "./routes/userRoutes";
import onboardingRoutes from "./routes/onboardingRoutes";
import captureRoutes from "./routes/captureRoutes";
import importRoutes from "./routes/importRoutes";
import reminderRoutes from "./routes/reminderRoutes";
import collectionRoutes from "./routes/collectionRoutes";
import { errorHandler, notFound } from "./middlewares/errorHandler";
import "./config/passport";
import { startReminderWorker } from "./jobs/reminderWorker";
import { startDigestCron } from "./jobs/digestCron";
import { connectRedis, disconnectRedis, getRedis } from "./config/redis";
import RedisStore from "rate-limit-redis";
import type { RedisReply } from "rate-limit-redis";
dotenv.config();

// Redis for shared rate-limiting state — falls back to in-memory when unavailable.
if (process.env.NODE_ENV !== "test") {
    void connectRedis();
}

const app = express();
const PORT = process.env.PORT || 3001;

// Request ID — attach to every request for traceability
app.use((req, _res, next) => {
    req.id = randomUUID();
    next();
});

// Security headers
app.use(helmet());

// Body parsing
app.use(express.json({ limit: "1mb" }));

// CORS
app.use(
    cors({
        origin: process.env.CLIENT_URL || "http://localhost:5173",
        credentials: true,
    })
);



// Logging — Apache-style, tags each line with the request id
app.use(
    morgan(':reqid ":method :url" :status :response-time ms', {
        skip: (req) => req.path === "/health" || req.path === "/api/health",
    })
);
morgan.token("reqid", (req: express.Request) => String(req.id || "-"));

const createRateLimitStore = () => {
    const redisClient = getRedis();
    if (redisClient) {
        return new RedisStore({
            sendCommand: (...args: Parameters<typeof redisClient.call>) =>
                redisClient.call(...args) as Promise<RedisReply>,
            prefix: "rl:",
        });
    }
    return undefined; // express-rate-limit defaults to its in-memory store when Redis is unavailable
};

const buildLimiter = (windowMs: number, limit: number, message: string) => {
    const store = createRateLimitStore();
    return rateLimit({
        windowMs,
        limit,
        ...(store ? { store } : {}),
        standardHeaders: "draft-7",
        legacyHeaders: false,
        message: { message },
    });
};

// Rate limiting — protect auth, content & AI endpoints from abuse
const authLimiter = buildLimiter(15 * 60 * 1000, 100, "Too many requests, please try again later");
const contentLimiter = buildLimiter(60 * 1000, 120, "Too many content requests, please slow down");
const aiLimiter = buildLimiter(60 * 1000, 20, "Too many AI requests, please slow down");
const shareLimiter = buildLimiter(60 * 1000, 30, "Too many share requests, please slow down");

// Routes (supports both /api/v1 and /api for frontend compatibility)
app.use("/api/v1/auth", authLimiter, authRoutes);
app.use("/api/auth", authLimiter, authRoutes);

app.use("/api/v1/content", contentLimiter, contentRoutes);
app.use("/api/content", contentLimiter, contentRoutes);

app.use("/api/v1/ai", aiLimiter, aiRoutes);
app.use("/api/ai", aiLimiter, aiRoutes);

app.use("/api/v1/agents", aiLimiter, agentRoutes);
app.use("/api/agents", aiLimiter, agentRoutes);

app.use("/api/v1/brain", shareLimiter, shareRoutes);
app.use("/api/brain", shareLimiter, shareRoutes);

app.use("/api/v1/tags", contentLimiter, tagRoutes);
app.use("/api/tags", contentLimiter, tagRoutes);

app.use("/api/v1/user", contentLimiter, userRoutes);
app.use("/api/user", contentLimiter, userRoutes);

app.use("/api/v1/onboarding", contentLimiter, onboardingRoutes);
app.use("/api/onboarding", contentLimiter, onboardingRoutes);

app.use("/api/v1/capture", contentLimiter, captureRoutes);
app.use("/api/capture", contentLimiter, captureRoutes);

app.use("/api/v1/import", contentLimiter, importRoutes);
app.use("/api/import", contentLimiter, importRoutes);

app.use("/api/v1/reminders", contentLimiter, reminderRoutes);
app.use("/api/reminders", contentLimiter, reminderRoutes);

app.use("/api/v1/collections", contentLimiter, collectionRoutes);
app.use("/api/collections", contentLimiter, collectionRoutes);

// Health check - reports DB connectivity for load balancers / uptime monitors
const healthCheck = async (_: express.Request, res: express.Response) => {
    const dbState = mongoose.connection.readyState;
    const dbUp = dbState === 1;
    const redisClient = getRedis();
    let redisUp = false;
    if(redisClient){
        try {
            await redisClient.ping();
            redisUp = true;
        } catch (error) {
            redisUp = false;
        }
    }
    res.status(dbUp ? 200 : 503).json({
        status: dbUp ? "OK" : "DEGRADED",
        db: dbUp ? "connected" : `disconnected (state ${dbState})`,
        cache: redisUp ? "connected" : "unavailable",
        timestamp: new Date().toISOString(),
    });
};

app.get("/health", healthCheck);
app.get("/api/health", healthCheck);

// 404 + centralized error handling
app.use(notFound);
app.use(errorHandler);

// Start Server & DB
const startServer = async () => {
    try {
        await connectDB();
        await connectRedis();
        const server = app.listen(PORT, () => {
            console.log(`🚀 Server running on http://localhost:${PORT}`);
        });

        startReminderWorker();
        startDigestCron();

        const shutdown = async (signal: string) => {
            console.log(`\n${signal} received. Shutting down gracefully...`);
            server.close(async () => {
                await disconnectRedis();
                await mongoose.connection.close();
                console.log("✅ Server shut down.");
                process.exit(0);
            });
            setTimeout(() => process.exit(1), 10000).unref();
        };

        process.on("SIGTERM", () => shutdown("SIGTERM"));
        process.on("SIGINT", () => shutdown("SIGINT"));
    } catch (error) {
        console.error("❌ Failed to start server:", error);
        process.exit(1);
    }
};

export { app };
export const initServer = startServer;
if (process.env.NODE_ENV !== "test") {
    startServer();
}