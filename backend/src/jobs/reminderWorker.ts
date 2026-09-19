import Reminder from "../models/Reminder"
import User from "../models/User";
import { sendMail } from "../services/emailService";

export const deliverDueReminders = async(): Promise<number> =>{
    const due =  await Reminder.find({status: "pending", dueAt: {$lte: new Date()}}).limit(100);
    let sent =0;
    for (const r of due){
        const user = await User.findById(r.userId);
        if(!user) {r.status = "cancelled";
            await r.save();
            continue;
        }
        const ok = await sendMail(
            user.email,
             "Reminder from your Second Brain",
            `<p>You set a reminder: <strong>${r.text}</strong></p>` +
            `<p><a href="${process.env.CLIENT_URL || "http://localhost:5173"}/dashboard" style="color:#6366f1;">Open your brain →</a></p>`
        );
        r.status = ok? "sent" : "pending";
        await r.save();
        sent += ok ? 1 : 0;
    }
    return sent;
}

export const startReminderWorker = (): NodeJS.Timeout => setInterval(()=> {void
    deliverDueReminders();
}, 60000);

