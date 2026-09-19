import { Response } from "express";
import z from "zod";
import { Types } from "mongoose";
import { AuthRequest } from "../middlewares/authMiddleware";
import { AppError } from "../middlewares/errorHandler";
import Collection from "../models/Collection";

const itemIdsSchema = z.object({ ids: z.array(z.string().min(1)).max(200) });

const toObjectId = (id: string): Types.ObjectId => {
    try { return new Types.ObjectId(id); } catch { throw new AppError(404, "Invalid id"); }
};

const requireUserId = (req: AuthRequest): string => {
    if (!req.userId) throw new AppError(401, "Unauthorized");
    return req.userId;
};

// GET /api/collections
export const listCollections = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = requireUserId(req);
        const collections = await Collection.find({ userId }).sort({ createdAt: 1 });
        res.json({ collections });
    } catch (error) {
        if (error instanceof AppError) { res.status(error.statusCode).json({ message: error.message }); return; }
        res.status(500).json({ message: "Failed to load collections" });
    }
};

// POST /api/collections — create (optionally nested under a parent)
export const createCollection = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = requireUserId(req);
        const parsed = z
            .object({ name: z.string().min(1, "Name is required").max(100), parentId: z.string().optional() })
            .safeParse(req.body);
        if (!parsed.success) { res.status(400).json({ message: parsed.error.issues[0]?.message || "Name is required" }); return; }
        const { name, parentId } = parsed.data;
        const collection = await Collection.create({
            userId,
            name: name.trim(),
            ...(parentId ? { parentId } : {}),
        });
        res.status(201).json({ message: "Collection created", collection });
    } catch (error) {
        if (error instanceof AppError) { res.status(error.statusCode).json({ message: error.message }); return; }
        res.status(500).json({ message: "Failed to create collection" });
    }
};

// POST /api/collections/:id/items — add (dedupe) items to a collection
export const addItems = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = requireUserId(req);
        const parsed = itemIdsSchema.safeParse(req.body);
        if (!parsed.success) { res.status(400).json({ message: "Provide ids" }); return; }
        const collection = await Collection.findOne({ _id: toObjectId(req.params.id as string), userId });
        if (!collection) throw new AppError(404, "Collection not found");
        const merged = new Set([...collection.itemIds.map(String), ...parsed.data.ids]);
        collection.itemIds = Array.from(merged).map((id) => toObjectId(id));
        await collection.save();
        res.json({ message: `Added ${parsed.data.ids.length} item(s)`, collection });
    } catch (error) {
        if (error instanceof AppError) { res.status(error.statusCode).json({ message: error.message }); return; }
        res.status(500).json({ message: "Failed to add items" });
    }
};

// DELETE /api/collections/:id/items — remove items from a collection
export const removeItems = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = requireUserId(req);
        const parsed = itemIdsSchema.safeParse(req.body);
        if (!parsed.success) { res.status(400).json({ message: "Provide ids" }); return; }
        const collection = await Collection.findOne({ _id: toObjectId(req.params.id as string), userId });
        if (!collection) throw new AppError(404, "Collection not found");
        const remove = new Set(parsed.data.ids);
        collection.itemIds = collection.itemIds.filter((id) => !remove.has(String(id)));
        await collection.save();
        res.json({ message: `Removed ${parsed.data.ids.length} item(s)`, collection });
    } catch (error) {
        if (error instanceof AppError) { res.status(error.statusCode).json({ message: error.message }); return; }
        res.status(500).json({ message: "Failed to remove items" });
    }
};

// DELETE /api/collections/:id — delete + unparent children
export const deleteCollection = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = requireUserId(req);
        const collection = await Collection.findOneAndDelete({ _id: toObjectId(req.params.id as string), userId });
        if (!collection) throw new AppError(404, "Collection not found");
        await Collection.updateMany({ userId, parentId: collection._id }, { $unset: { parentId: 1 } });
        res.json({ message: "Collection deleted" });
    } catch (error) {
        if (error instanceof AppError) { res.status(error.statusCode).json({ message: error.message }); return; }
        res.status(500).json({ message: "Failed to delete collection" });
    }
};