import { Router } from "express";
import { importContent } from "../controllers/importController";
import { authenticate } from "../middlewares/authMiddleware";

const router = Router();
router.use(authenticate);
router.post("/:source", importContent);
export default router;