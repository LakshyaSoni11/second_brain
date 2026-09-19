import Content from "../models/Content";
import User from "../models/User"
import { sendMail } from "../services/emailService";
import { buildFallbackAnswer, retrieveBrain } from "../services/ragService";


export const sendWeeklyDigests = async (): Promise<number> =>{
    const users = await User.find({
        emailDigest: true, isVerified: true
    }).limit(200);
    let sent = 0;
    for(const user of users){
        const weekAgo = new Date(Date.now() - 7 * 86400 * 1000);
        const items = await Content.find({userId: user._id, createdAt: {$gte: weekAgo}}).sort({createdAt: -1}).limit(15);
        if(items.length === 0) continue;
        const retrieval = await retrieveBrain(String(user._id), "digest my recent saves.", 5);
        const summary = buildFallbackAnswer("Show me a digest of my recent saves", retrieval.sources, retrieval.typeFilter, retrieval.recencyBoost, retrieval.hasContent, retrieval.action);
        const html = `<h2>Your Second Brain, this week</h2>
          <p>You saved <strong>${items.length}</strong> item(s).</p>
          <div style="white-space:pre-wrap;background:#f7f7f8;padding:1rem;border-radius:8px;">${summary.replace(/\n/g, "<br/>")}</div>
          <p><a href="${process.env.CLIENT_URL || "http://localhost:5173"}/dashboard">Open your brain →</a></p>`;

        const ok = await sendMail(user.email, "Your Second Brain this week", html);
        if (ok) sent++;

    }
    return sent;
};


export const startDigestCron = (): NodeJS.Timeout => {
    const fire = () =>{
        const day = new Date().getDay();
        if(day === 1) void sendWeeklyDigests();
    };
    fire();
    return setInterval(fire, 30 * 60_000);
}