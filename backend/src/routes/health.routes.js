import { Router } from "express";
import { pingDB } from "../config/db.js";

const router = Router();

// Basic liveness check (process is running)
router.get("/health", (_req, res) => {
    res.status(200).json({ ok: true });
});

// Readiness check (verifies MongoDB is reachable)
router.get("/ready", async (_req, res) => {
    const dbUp = await pingDB();
    if (!dbUp) {
        return res.status(503).json({ ok: false, db: "down" });
    }
    return res.status(200).json({ ok: true, db: "up" });
});

export default router;
