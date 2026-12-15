"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.drawController = void 0;
const draw_service_1 = require("../services/draw.service");
const asyncHandler_1 = require("../utils/asyncHandler");
exports.drawController = {
    prepare: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const draw = await draw_service_1.drawService.prepare(req.params.raffleId);
        res.json(draw);
    }),
    execute: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const result = await draw_service_1.drawService.execute(req.params.raffleId);
        res.json(result);
    }),
    getProof: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        res.json(await draw_service_1.drawService.getProof(req.params.raffleId));
    }),
    publicProof: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        res.json(await draw_service_1.drawService.getPublicProof(req.params.raffleId));
    }),
};
