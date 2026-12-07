import { Router } from "express";
import { toggleShare, getShareStatus, getSharedBrain } from "../controllers/shareController";
import { authenticate } from "../middlewares/authMiddleware";
import { askSharedBrain, copySharedBrain } from "../controllers/SharedChatController";
import { cacheMiddleware } from "../middlewares/cache";

const router = Router();

// Protected endpoint to enable/disable sharing
router.post("/share", authenticate, toggleShare);

// Protected endpoint to get share status (cached 60s)
router.get("/share/status", authenticate, cacheMiddleware({ ttlSeconds: 60, keyPrefix: "status" }), getShareStatus);

// Public endpoint to view a shared brain by hash
router.get("/:hash",cacheMiddleware({ttlSeconds:60, keyPrefix: "brain"}), getSharedBrain);

//route to chat with shared brain
router.post("/:hash/chat", askSharedBrain);

//copy others brain
router.post("/:hash/copy", authenticate, copySharedBrain);



export default router;
