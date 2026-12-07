import { Router } from "express";
import passport from "passport";
import jwt from "jsonwebtoken";
import { signup, signin, verifyEmail, forgotPassword, resetPassword, issueTokenForUser } from "../controllers/authControllers";
import { AppError } from "../middlewares/errorHandler";
import User from "../models/User";

const router = Router();

router.post("/signup", signup);
router.post("/signin", signin);
router.get("/verify-email", verifyEmail);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

const oauthRedirect = (provider: "google" | "github") => {
    const handler = (req: import("express").Request, res: import("express").Response) => {
        const profile = req.user as { _id?: unknown; id?: unknown } | undefined;
        const rawId = profile?._id ?? profile?.id;
        if (!rawId) {
            throw new AppError(401, "OAuth failed — no account matched");
        }
        const token = issueTokenForUser(String(rawId));
        res.redirect(`${process.env.CLIENT_URL || "http://localhost:5173"}/oauth?token=${token}`);
    };
    return handler;
};

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    router.get("/google", passport.authenticate("google", { session: false, scope: ["profile", "email"] }));
    router.get("/google/callback", passport.authenticate("google", { session: false, failureRedirect: "/signin?error=oauth" }), oauthRedirect("google"));

    // Google Calendar connect — browser navigation, so identity rides in ?token= and
    // comes back via a short-lived purpose-scoped state JWT.
    const BACKEND = process.env.BACKEND_URL || "http://localhost:3001";
    const CLIENT = process.env.CLIENT_URL || "http://localhost:5173";
    const calRedirectUri = `${BACKEND}/api/auth/google/calendar/callback`;

    router.get("/google/calendar", (req, res) => {
        let userId: string;
        try {
            userId = (jwt.verify(String(req.query.token || ""), process.env.JWT_SECRET!) as { userId: string }).userId;
        } catch {
            res.status(401).json({ message: "Invalid or expired token" });
            return;
        }
        const state = jwt.sign({ userId, purpose: "calendar" }, process.env.JWT_SECRET!, { expiresIn: "10m" });
        const qs = new URLSearchParams({
            client_id: process.env.GOOGLE_CLIENT_ID!,
            redirect_uri: calRedirectUri,
            response_type: "code",
            scope: "openid email profile https://www.googleapis.com/auth/calendar.events",
            access_type: "offline",
            prompt: "consent",
            state,
        });
        res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${qs}`);
    });

    router.get("/google/calendar/callback", async (req, res) => {
        try {
            const decoded = jwt.verify(String(req.query.state || ""), process.env.JWT_SECRET!) as { userId?: string; purpose?: string };
            if (decoded.purpose !== "calendar" || !decoded.userId) throw new Error("bad state");
            const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
                method: "POST",
                headers: { "content-type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({
                    client_id: process.env.GOOGLE_CLIENT_ID!,
                    client_secret: process.env.GOOGLE_CLIENT_SECRET!,
                    code: String(req.query.code || ""),
                    redirect_uri: calRedirectUri,
                    grant_type: "authorization_code",
                }),
            });
            if (!tokenRes.ok) throw new Error(`code exchange failed: ${tokenRes.status}`);
            const tokens = (await tokenRes.json()) as { access_token?: string; refresh_token?: string; expires_in?: number };
            if (!tokens.access_token) throw new Error("no access token");
            const set: Record<string, unknown> = {
                googleAccessToken: tokens.access_token,
                googleTokenExpires: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
            };
            if (tokens.refresh_token) set.googleRefreshToken = tokens.refresh_token;
            await User.updateOne({ _id: decoded.userId }, { $set: set });
            res.redirect(`${CLIENT}/settings?calendar=connected`);
        } catch (error) {
            console.error("Calendar connect failed:", error);
            res.redirect(`${CLIENT}/settings?calendar=error`);
        }
    });
}

if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
    router.get("/github", passport.authenticate("github", { session: false, scope: ["user:email"] }));
    router.get("/github/callback", passport.authenticate("github", { session: false, failureRedirect: "/signin?error=oauth" }), oauthRedirect("github"));
}

export default router;