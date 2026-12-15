"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorMiddleware = errorMiddleware;
const logger_1 = require("../config/logger");
const httpError_1 = require("../utils/httpError");
function errorMiddleware(err, _req, res, _next) {
    const status = err instanceof httpError_1.HttpError ? err.status : 500;
    if (status >= 500)
        logger_1.logger.error(err);
    res.status(status).json({ error: err.message ?? "Internal Server Error" });
}
