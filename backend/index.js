import "dotenv/config";
import app from "./src/app.js";
import { connectDB, disconnectDB } from "./src/config/db.js";

const PORT = Number(process.env.PORT) || 3000;
const MONGO_URI = process.env.MONGO_URI;

async function start() {
    await connectDB(MONGO_URI);
    console.log("Connected to MongoDB");

    const server = app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });

    const shutdown = async (signal) => {
        console.log(`${signal} received, closing server...`);
        server.closeAllConnections?.();
        server.close(async () => {
            await disconnectDB();
            process.exit(0);
        });
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch((err) => {
    console.error("Startup failed:", err.message);
    process.exit(1);
});
