import { Request, Response, NextFunction } from "express";
import { logger } from "../config/logger";
import { HttpError } from "../utils/httpError";

export function errorMiddleware(err: any, _req: Request, res: Response, _next: NextFunction) {
  const status = err instanceof HttpError ? err.status : 500;
  if (status >= 500) logger.error(err);
  res.status(status).json({ error: err.message ?? "Internal Server Error" });
}