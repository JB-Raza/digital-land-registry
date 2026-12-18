// Throw this from routes/services whenever you want a clean HTTP error response
export class AppError extends Error {
    constructor(statusCode, code, message) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
    }
}

export function notFoundHandler(req, _res, next) {
    next(new AppError(404, "NOT_FOUND", `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, _req, res, _next) {
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({
            error: { code: err.code, message: err.message },
        });
    }

    if (err?.name === "ValidationError") {
        return res.status(400).json({
            error: { code: "VALIDATION_ERROR", message: err.message },
        });
    }

    if (err?.code === 11000) {
        return res.status(409).json({
            error: { code: "DUPLICATE_KEY", message: "Record already exists" },
        });
    }

    console.error("Unhandled error:", err);
    return res.status(500).json({
        error: { code: "INTERNAL_ERROR", message: "Something went wrong" },
    });
}
