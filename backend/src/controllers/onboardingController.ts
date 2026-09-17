import { Response } from "express";
import Content from "../models/Content";
import { AuthRequest } from "../middlewares/authMiddleware";
import { AppError } from "../middlewares/errorHandler";
import { SAMPLE_BRAIN } from "../data/sampleBrain";

// POST /api/onboarding/sample — seed a fresh account with example items.
// Refuses to run if the user already has content so it never pollutes a real brain.
export const loadSample = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.userId;
        if (!userId) throw new AppError(401, "Unauthorized");

        const existing = await Content.countDocuments({ userId });
        if (existing > 0) {
            res.status(409).json({ message: "Your brain already has items" });
            return;
        }

        const docs = SAMPLE_BRAIN.map((it) => ({
            userId,
            type: it.type,
            title: it.title,
            tags: it.tags,
            ...(it.link ? { link: it.link } : {}),
            ...(it.description ? { description: it.description } : {}),
        }));
        await Content.insertMany(docs);

        res.status(201).json({ message: "Sample brain loaded", added: docs.length });
    } catch (error) {
        if (error instanceof AppError) {
            res.status(error.statusCode).json({ message: error.message });
            return;
        }
        res.status(500).json({ message: "Failed to load sample" });
    }
};