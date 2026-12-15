import { Request, Response } from "express";
import { drawService } from "../services/draw.service";
import { asyncHandler } from "../utils/asyncHandler";

export const drawController = {
  prepare: asyncHandler(async (req: Request, res: Response) => {
    const draw = await drawService.prepare(req.params.raffleId);
    res.json(draw);
  }),
  execute: asyncHandler(async (req: Request, res: Response) => {
    const result = await drawService.execute(req.params.raffleId);
    res.json(result);
  }),
  getProof: asyncHandler(async (req: Request, res: Response) => {
    res.json(await drawService.getProof(req.params.raffleId));
  }),
  publicProof: asyncHandler(async (req: Request, res: Response) => {
    res.json(await drawService.getPublicProof(req.params.raffleId));
  }),
};