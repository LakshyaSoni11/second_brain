import { Router } from "express";
import { loadSample } from "../controllers/onboardingController";
import { authenticate } from "../middlewares/authMiddleware";

const router = Router();

router.use(authenticate);

router.post("/sample", loadSample);

export default router;