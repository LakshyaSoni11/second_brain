import z from "zod";
import { Response, Request } from "express";
import { AuthRequest } from "../middlewares/authMiddleware";
import { AppError } from "../middlewares/errorHandler";
import { detectAndParse } from "../services/importer";
import { hashLink } from "./contentBulkController";
import Content from "../models/Content";

const importSchema = z.object({
    source: z.enum(["pocket", "raindrop", "bookmarks", "csv"]),
    content: z.string().min(1).max(5_000_000),
});

export const importContent = async(req: AuthRequest, res: Response): Promise<void> =>{
    try {
        if(!req.userId) throw new AppError(401, "Unauthorized");
        const parsed = importSchema.safeParse(req.body);
        if(!parsed.success){
            res.status(400).json({message: "Invalid import payload"});
            return;
        }
        const items = detectAndParse(parsed.data.source, parsed.data.content);
        let added = 0, skipped =0;
        for(let i=0; i< items.length; i++){
            const it = items[i];
            const linkHash = hashLink(it?.link);
            if(linkHash){
                const dup = await Content.exists({
                    userId: req.userId, linkHash
                });
                if(dup) { skipped++; continue;}
            }
            const newC = new Content({
                userId: req.userId,
                type: it?.type || "link",
                title: it?.title || "Untitled",
                tags: it?.tags || [],
                link: it?.link || undefined,
                linkHash: linkHash || undefined,
                description: it?.description || undefined,
                createdAt: it?.createdAt || undefined
            });
            await newC.save();
            added++;
            if(i % 100 === 0) await new Promise((r) =>setTimeout(r, 0));//delay to avoid rate limit
        }
        res.json({ message: `Imported ${added} item(s) to your brain.`,added, skipped});
    } catch (error) {
        if (error instanceof AppError) { res.status(error.statusCode).json({ message: error.message }); return; }
        res.status(500).json({ message: "Import failed" });
    }
};

