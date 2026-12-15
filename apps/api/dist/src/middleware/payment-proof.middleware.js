"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentProofUpload = paymentProofUpload;
const multer_1 = __importDefault(require("multer"));
const httpError_1 = require("../utils/httpError");
const upload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, callback) => {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
            callback(new httpError_1.HttpError(400, "Upload a JPEG, PNG, or WebP screenshot"));
            return;
        }
        callback(null, true);
    },
});
function paymentProofUpload(req, res, next) {
    upload.single("proof")(req, res, (error) => {
        if (error instanceof multer_1.default.MulterError) {
            next(new httpError_1.HttpError(400, error.code === "LIMIT_FILE_SIZE"
                ? "Screenshot must be 5 MB or smaller"
                : "Upload one screenshot"));
            return;
        }
        next(error);
    });
}
