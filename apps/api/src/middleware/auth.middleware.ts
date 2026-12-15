import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { HttpError } from "../utils/httpError";

export function authRequired(req: Request, _res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) return next(new HttpError(401, "Missing token"));
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as any;
    (req as any).user = { id: payload.sub, phone: payload.phone, role: payload.role };
    next();
  } catch {
    next(new HttpError(401, "Invalid or expired token"));
  }
}