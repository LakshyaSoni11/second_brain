import User from "../models/User";

const tokenURL = "https://oauth2.googleapis.com/token";
const eventsURL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

const formBody = (init: Record<string, string>): URLSearchParams => new URLSearchParams(init);

const accessTokenFor = async (userId: string): Promise<string | null> => {
    const u = await User.findById(userId).select("googleAccessToken googleRefreshToken googleTokenExpires");
    if (!u) return null;
    if (u.googleAccessToken && u.googleTokenExpires && u.googleTokenExpires.getTime() > Date.now() + 60_000) {
        return u.googleAccessToken;
    }
    if (!u.googleRefreshToken) return u.googleAccessToken || null;
    const res = await fetch(tokenURL, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: formBody({
            client_id: process.env.GOOGLE_CLIENT_ID || "",
            client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
            refresh_token: u.googleRefreshToken,
            grant_type: "refresh_token",
        }),
    });
    if (!res.ok) {
        console.error("Google token refresh failed:", res.status);
        return null;
    }
    const j = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!j.access_token) return null;
    u.googleAccessToken = j.access_token;
    u.googleTokenExpires = new Date(Date.now() + (j.expires_in ?? 3600) * 1000);
    await u.save();
    return j.access_token;
};

export type CalendarResult = "created" | "skipped" | "failed";

/**
 * Creates a 30-min event on the user's primary Google Calendar.
 * "skipped" = user hasn't connected their calendar (not an error).
 * ponytail: no event deletion/cancel sync — track googleEventId on Reminder and
 * call DELETE /events/{id} if reminders become cancellable from chat.
 */
export const createCalendarEvent = async (
    userId: string,
    opts: { title: string; description?: string; start: Date; end: Date }
): Promise<CalendarResult> => {
    try {
        const token = await accessTokenFor(userId);
        if (!token) return "skipped";
        const res = await fetch(eventsURL, {
            method: "POST",
            headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
            body: JSON.stringify({
                summary: opts.title,
                description: opts.description,
                start: { dateTime: opts.start.toISOString() },
                end: { dateTime: opts.end.toISOString() },
            }),
        });
        return res.ok ? "created" : "failed";
    } catch (error) {
        console.error("Calendar event creation failed:", error);
        return "failed";
    }
};
