import { GoogleGenAI, Type, type Schema } from "@google/genai";
import {
  floorLayoutDraftSchema,
  normalizeFloorLayoutDraft,
  type NormalizedFloorLayoutDraft,
} from "./schema";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";

export class FloorPlanAiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FloorPlanAiConfigError";
  }
}

const FLOOR_LAYOUT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    roomWidth: {
      type: Type.NUMBER,
      description: "Estimated width of the room in meters (6 to 30).",
    },
    roomDepth: {
      type: Type.NUMBER,
      description: "Estimated depth of the room in meters (6 to 30).",
    },
    summary: {
      type: Type.STRING,
      description:
        "Concise summary in Indonesian describing the detected tables and zones.",
    },
    tables: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          tableNumber: {
            type: Type.INTEGER,
            description: "Sequential 1-based table number.",
          },
          code: {
            type: Type.STRING,
            description: "Short code like M-01, M-02.",
          },
          label: {
            type: Type.STRING,
            description: "Display label like Meja 01, Meja 02.",
          },
          zone: {
            type: Type.STRING,
            description: "Area name such as Window Area, Main Dining, VIP.",
          },
          shape: {
            type: Type.STRING,
            enum: ["round", "square", "rect"],
            description: "Table shape in 3D.",
          },
          seats: {
            type: Type.INTEGER,
            description: "Estimated seat count (1 to 12).",
          },
          x: {
            type: Type.NUMBER,
            description:
              "Center X coordinate in meters, from -roomWidth/2 (left) to +roomWidth/2 (right).",
          },
          z: {
            type: Type.NUMBER,
            description:
              "Center Z coordinate in meters, from -roomDepth/2 (top/back) to +roomDepth/2 (bottom/front).",
          },
          rotationDeg: {
            type: Type.INTEGER,
            description: "Rotation in degrees (typically 0 or 90).",
          },
        },
        required: ["tableNumber", "shape", "seats", "x", "z"],
      },
    },
  },
  required: ["roomWidth", "roomDepth", "summary", "tables"],
};

export async function generateFloorPlanFromSketch(input: {
  imageBuffer: Buffer;
  mimeType: string;
  notes?: string;
}): Promise<{ layout: NormalizedFloorLayoutDraft; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new FloorPlanAiConfigError(
      "GEMINI_API_KEY belum dikonfigurasi di file .env. Silakan tambahkan GEMINI_API_KEY atau gunakan tombol Coba Data Sample."
    );
  }

  const modelUsed = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const ai = new GoogleGenAI({ apiKey });

  const notesSection = input.notes?.trim()
    ? `\nAdditional user notes/constraints:\n${input.notes.trim()}\n`
    : "";

  const prompt = [
    "Analyze the uploaded cafe/restaurant floor plan sketch image and convert it into a structured 3D top-down coordinate layout.",
    "Coordinate system rules:",
    "- The center of the rectangular floor is (0, 0).",
    "- x runs left (-roomWidth/2) to right (+roomWidth/2) in meters.",
    "- z runs top/back (-roomDepth/2) to bottom/front (+roomDepth/2) in meters.",
    "- Keep comfortable walking clearance between tables so they do not overlap, and keep all tables inside the floor edges.",
    "- Map each visible table to 'round' (circular, typically 2-4 seats), 'square' (square, typically 2-4 seats), or 'rect' (rectangular, typically 4-8 seats).",
    "- Set rotationDeg to 0 for horizontal rectangular tables and 90 for vertical rectangular tables.",
    "- Assign sequential tableNumber starting from 1, code like 'M-01', label like 'Meja 01', and a descriptive zone.",
    "- Write the 'summary' field concisely in Indonesian.",
    notesSection,
  ]
    .filter(Boolean)
    .join("\n");

  const response = await ai.models.generateContent({
    model: modelUsed,
    contents: [
      {
        inlineData: {
          data: input.imageBuffer.toString("base64"),
          mimeType: input.mimeType,
        },
      },
      prompt,
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: FLOOR_LAYOUT_RESPONSE_SCHEMA,
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error("Gemini tidak mengembalikan output JSON layout.");
  }

  const parsedJson = JSON.parse(rawText) as unknown;
  const validated = floorLayoutDraftSchema.parse(parsedJson);
  const layout = normalizeFloorLayoutDraft(validated);

  return { layout, modelUsed };
}
