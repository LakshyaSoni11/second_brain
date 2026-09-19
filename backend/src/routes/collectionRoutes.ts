import { Router } from "express";
import { listCollections, createCollection, addItems, removeItems, deleteCollection } from "../controllers/collectionController";
import { authenticate } from "../middlewares/authMiddleware";

const router = Router();
router.use(authenticate);
router.get("/", listCollections);
router.post("/", createCollection);
router.post("/:id/items", addItems);
router.delete("/:id/items", removeItems);
router.delete("/:id", deleteCollection);
export default router;