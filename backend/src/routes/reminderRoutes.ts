import { Router } from "express";
import { cancelReminder, createReminder, listReminders } from "../controllers/reminderController";
import { authenticate } from "../middlewares/authMiddleware";


const router = Router();
router.use(authenticate);
router.get("/", listReminders);
router.post("/", createReminder);
router.delete("/:id", cancelReminder);
export default router;