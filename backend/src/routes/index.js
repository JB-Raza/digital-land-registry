import { Router } from "express";
import healthRoutes from "./health.routes.js";

const router = Router();

// Mount feature routes here as you add them (e.g. auth, parcels, transfers)
router.use(healthRoutes);

export default router;
