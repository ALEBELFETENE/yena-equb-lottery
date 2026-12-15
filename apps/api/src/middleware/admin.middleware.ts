import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { HttpError } from "../utils/httpError";

export function adminOnly(req: Request, _res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) return next(new HttpError(401, "Missing token"));
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as { role: string };
    if (payload.role !== "admin") return next(new HttpError(403, "Admin only"));
    (req as any).user = payload;
    next();
  } catch {
    next(new HttpError(401, "Invalid token"));
  }
}