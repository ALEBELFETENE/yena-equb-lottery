import { NextFunction, Request, Response } from "express";
import multer from "multer";
import { HttpError } from "../utils/httpError";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      callback(new HttpError(400, "Upload a JPEG, PNG, or WebP screenshot"));
      return;
    }
    callback(null, true);
  },
});

export function paymentProofUpload(req: Request, res: Response, next: NextFunction) {
  upload.single("proof")(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      next(new HttpError(400, error.code === "LIMIT_FILE_SIZE"
        ? "Screenshot must be 5 MB or smaller"
        : "Upload one screenshot"));
      return;
    }
    next(error);
  });
}
