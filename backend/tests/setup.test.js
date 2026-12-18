import "dotenv/config";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import app from "../src/app.js";
import { connectDB, disconnectDB, withTransaction } from "../src/config/db.js";

const TEST_URI = process.env.MONGO_TEST_URI;

let server;
let baseUrl;

// Simple scratch model to verify MongoDB transaction rollbacks
const TxScratch = mongoose.model(
    "TxScratch",
    new mongoose.Schema({ label: { type: String, required: true } }),
);

describe("Phase 1 — Setup, health & transactions", () => {
    before(async () => {
        server = app.listen(0);
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
    });

    after(async () => {
        await disconnectDB();
        await new Promise((resolve) => server.close(resolve));
    });

    it("GET /health returns 200 even before DB connects", async () => {
        const res = await fetch(`${baseUrl}/health`);
        assert.equal(res.status, 200);
        assert.deepEqual(await res.json(), { ok: true });
    });

    it("GET /ready returns 503 when disconnected and 200 when connected", async () => {
        const downRes = await fetch(`${baseUrl}/ready`);
        assert.equal(downRes.status, 503);
        assert.deepEqual(await downRes.json(), { ok: false, db: "down" });

        assert.ok(TEST_URI, "MONGO_TEST_URI must be set in .env");
        await connectDB(TEST_URI);

        const upRes = await fetch(`${baseUrl}/ready`);
        assert.equal(upRes.status, 200);
        assert.deepEqual(await upRes.json(), { ok: true, db: "up" });
    });

    it("aborts a failed transaction and leaves no document behind", async () => {
        // Ensure collection exists before starting a multi-doc transaction
        await TxScratch.createCollection();
        await TxScratch.deleteMany({});

        await assert.rejects(
            withTransaction(async (session) => {
                await TxScratch.create([{ label: "should-rollback" }], { session });
                throw new Error("Simulated abort");
            }),
            { message: "Simulated abort" },
        );

        const count = await TxScratch.countDocuments({});
        assert.equal(count, 0);

        await TxScratch.collection.drop().catch(() => {});
    });
});
