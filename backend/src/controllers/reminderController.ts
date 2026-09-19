import z from "zod";
import { AuthRequest } from "../middlewares/authMiddleware";
import Reminder, { IReminder } from "../models/Reminder";
import { Response } from "express";
import { AppError } from "../middlewares/errorHandler";


const createSchema = z.object({
    text: z.string().min(1).max(1000),
    dueAt: z.string().datetime({offset: true}),
    contentId: z.string().optional(),
});


export const listReminders = async (req: AuthRequest, res: Response): Promise<void> =>{
    try {
        if(!req.userId) throw new AppError(401, "Unauthorized");
        const reminders = await Reminder.find({userId: req.userId}).sort({dueAt: 1}).limit(100);
        res.json({reminders})
    } catch (error) {
        if(error instanceof AppError) {
            res.status(error.statusCode).json({message: error.message});
            return;
    }
        res.status(500).json({message:"Failed to load reminders."});
        return;
    }
} 

export const createReminder = async(req: AuthRequest, res: Response): Promise<void> =>{
    try {
        if(!req.userId) throw new AppError(401, "Unauthorized");
        const parsed = createSchema.safeParse(req.body);
        if(!parsed.success){
            res.status(400).json({message: parsed.error.issues[0]?.message || "Invalid reminder data"});
            return;
        }
        const data = Object.fromEntries(
            Object.entries(parsed.data).filter(([, v]) => v !== undefined)
        );
        const reminder = await Reminder.create({userId: req.userId, ...data});
        res.status(201).json({message:"Reminder created", reminder});
    } catch (error) {
        if(error instanceof AppError){
            res.status(error.statusCode).json({message:error.message});
            return;
        }
        res.status(500).json({message:"Failed to create reminder."});
        return;
    }
}

export const cancelReminder = async (req: AuthRequest, res: Response): Promise<void> =>{
    try {
        if(!req.userId) throw new AppError(401, "Unauthorized");
        const reminder = await Reminder.findOneAndUpdate(
            {_id: req.params.id, userId: req.userId, status: "pending"} as any,
            {$set: {status: "cancelled"}},
            {new: true}
        );
        if(!reminder) throw new AppError(404, "Reminder not found.");
        res.json({message: "Reminder cancelled.", reminder});

    } catch (error) {
        if(error instanceof AppError){ res.status(error.statusCode).json({message: error.message}); return; }
        res.status(500).json({message: "Failed to cancel reminder."});
    }
};