import mongoose from "mongoose";

// Keep connection setup and health checks in one place
export async function connectDB(uri) {
    if (!uri) {
        throw new Error("MONGO_URI is missing in environment variables");
    }

    await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5000,
    });
}

export async function disconnectDB() {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
}

export async function pingDB() {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
        return false;
    }

    try {
        await mongoose.connection.db.admin().ping();
        return true;
    } catch {
        return false;
    }
}
