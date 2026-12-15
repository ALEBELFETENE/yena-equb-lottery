"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractTextFromImage = extractTextFromImage;
// apps/api/src/services/ocr.service.ts
const tesseract_js_1 = __importDefault(require("tesseract.js"));
async function extractTextFromImage(filePath) {
    const { data } = await tesseract_js_1.default.recognize(filePath, "eng+amh");
    return data.text;
}
