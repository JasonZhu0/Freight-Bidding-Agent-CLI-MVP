import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import OpenAI from "openai";

import { logError, logIntake } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

dotenv.config({ path: path.join(projectRoot, ".env"), quiet: true });

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const SYSTEM_PROMPT = `You are a logistics data extraction tool. Your only job is to read unstructured freight request text and return structured data.

You MUST respond with a single valid JSON object (no markdown fences, no commentary). The word "json" is required for this mode.

The JSON object MUST contain exactly these keys:
- origin (string)
- destination (string)
- weight (string)
- dimensions (string)
- freightClass (string)
- isHazmat (boolean)
- accessorials (string OR array of strings — use an array when multiple distinct services are listed)
- pickupDate (string — preserve phrasing like relative dates when given)
- customerId (string — e.g. "Customer A", "Customer B", "Customer C" when referenced)

Rules:
- Copy units and quantities faithfully when present (e.g. keep "850 lbs" if stated that way).
- If a string field is missing, use "".
- If no accessorials, use "" or [] consistently with what fits the text.
- isHazmat: true only if hazardous material is clearly yes; otherwise false.
- Do not invent cities or weights; only use what the text supports.`;

/**
 * Uses an OpenAI-compatible chat API to extract PRD §5.A fields as JSON.
 * @param {string} textInput — raw email / message text
 * @returns {Promise<Record<string, unknown>>}
 */
export async function parseFreightRequest(textInput) {
  if (!process.env.OPENAI_API_KEY?.trim()) {
    const err = new Error("OPENAI_API_KEY is missing or empty");
    logError(err.message);
    throw err;
  }
  if (!process.env.OPENAI_BASE_URL?.trim()) {
    const err = new Error("OPENAI_BASE_URL is missing or empty");
    logError(err.message);
    throw err;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: textInput },
      ],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw || typeof raw !== "string") {
      throw new Error("Empty or invalid completion content");
    }

    const parsed = JSON.parse(raw);
    logIntake("Freight request parsed successfully.");
    return parsed;
  } catch (err) {
    logError("parseFreightRequest failed:", err?.message ?? String(err));
    throw err;
  }
}
