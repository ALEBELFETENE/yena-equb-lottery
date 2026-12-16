// backend/src/services/ocr.service.ts
import Tesseract from "tesseract.js";

export async function extractTextFromImage(filePath: string): Promise<string> {
  const { data } = await Tesseract.recognize(filePath, "eng+amh");
  return data.text;
}
