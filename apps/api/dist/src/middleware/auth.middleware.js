"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRequired = authRequired;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const httpError_1 = require("../utils/httpError");
function authRequired(req, _res, next) {
    const token = req.headers.authorization?.replace("Bearer ", "");
    if (!token)
        return next(new httpError_1.HttpError(401, "Missing token"));
    try {
        const payload = jsonwebtoken_1.default.verify(token, env_1.env.JWT_SECRET);
        req.user = { id: payload.sub, phone: payload.phone, role: payload.role };
        next();
    }
    catch {
        next(new httpError_1.HttpError(401, "Invalid or expired token"));
    }
}
