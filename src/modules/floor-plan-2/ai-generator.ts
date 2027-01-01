import { GoogleGenAI, Type, type Schema } from "@google/genai";
import {
  floorPlan2DraftSchema,
  normalizeFloorPlan2Draft,
  type FloorPlan2Model,
  type NormalizedFloorPlan2Draft,
} from "./schema";

export const DEFAULT_FLOOR_PLAN_2_MODEL: FloorPlan2Model = "gemini-3.8-flash";

export class FloorPlanAiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FloorPlanAiConfigError";
  }
}

const FLOOR_PLAN_2_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description:
        "Concise Indonesian summary describing the building shape, walls, doors, zones, and table count.",
    },
    roomWidth: {
      type: Type.NUMBER,
      description: "Overall bounding width of the floor plan in meters (6 to 60).",
    },
    roomDepth: {
      type: Type.NUMBER,
      description: "Overall bounding depth of the floor plan in meters (6 to 60).",
    },
    detectedElements: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "Short Indonesian labels (2-5 words each, max 60 chars) listing architectural and furniture elements detected in the sketch.",
    },
    tables: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          tableNumber: {
            type: Type.INTEGER,
            description: "Unique sequential 1-based table number matching the HTML scene.",
          },
          code: {
            type: Type.STRING,
            description: "Short table code such as M-01, M-02.",
          },
          label: {
            type: Type.STRING,
            description: "Display label such as Meja 01, Meja 02.",
          },
          zone: {
            type: Type.STRING,
            description: "Zone or wing name based on the sketch.",
          },
          shape: {
            type: Type.STRING,
            enum: ["round", "square", "rect"],
            description: "Closest table shape category.",
          },
          seats: {
            type: Type.INTEGER,
            description: "Estimated seating capacity (1 to 20).",
          },
          x: {
            type: Type.NUMBER,
            description: "Approximate X coordinate in meters.",
          },
          z: {
            type: Type.NUMBER,
            description: "Approximate Z coordinate in meters.",
          },
          rotationDeg: {
            type: Type.INTEGER,
            description: "Rotation angle in degrees (0 to 359).",
          },
        },
        required: ["tableNumber", "shape", "seats"],
      },
    },
    html: {
      type: Type.STRING,
      description:
        "Complete standalone <!DOCTYPE html> ... </html> Three.js 3D floor plan scene.",
    },
  },
  required: [
    "summary",
    "roomWidth",
    "roomDepth",
    "detectedElements",
    "tables",
    "html",
  ],
};

export async function generateFloorPlan2Html(input: {
  imageBuffer: Buffer;
  mimeType: string;
  notes?: string;
  model?: FloorPlan2Model;
}): Promise<{ draft: NormalizedFloorPlan2Draft; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new FloorPlanAiConfigError(
      "GEMINI_API_KEY belum dikonfigurasi di file .env. Silakan tambahkan GEMINI_API_KEY atau gunakan tombol Coba Sample High-Fidelity."
    );
  }

  const modelUsed =
    input.model ??
    (process.env.GEMINI_PRO_MODEL?.trim() ||
      process.env.GEMINI_MODEL?.trim() ||
      DEFAULT_FLOOR_PLAN_2_MODEL);

  const ai = new GoogleGenAI({ apiKey });

  const notesBlock = input.notes?.trim()
    ? `\nAdditional user notes/instructions:\n${input.notes.trim()}\n`
    : "";

  const prompt = [
    "You are an expert 3D architectural visualizer and Three.js engineer.",
    "Analyze the uploaded floor plan sketch and generate BOTH:",
    "1) Structured metadata (`summary`, `roomWidth`, `roomDepth`, `detectedElements`, `tables[]`).",
    "2) A complete, self-contained, high-fidelity HTML file (`html`: `<!DOCTYPE html> ... </html>`) using Three.js that faithfully recreates the EXACT architecture and layout of the sketch.",
    "",
    "ARCHITECTURAL FIDELITY RULES:",
    "- Reproduce the EXACT building footprint and walls from the sketch! If the building is W-shaped, L-shaped, U-shaped, polygonal, or has angled wings, build the floor slab using `THREE.Shape` + `THREE.ExtrudeGeometry` rotated onto the XZ plane (`rotation.x = -Math.PI / 2`) so the floor matches the sketch silhouette.",
    "- Build perimeter and interior walls along every wall segment at their exact angles (including diagonal walls!). If the sketch uses colored walls (such as architectural blue walls), reflect that wall color tastefully (or warm stone `#DDD8CE` if uncolored), and leave clear openings/doors for entrances and translucent glass panes for windows.",
    "- Include booths, banquette sofas, counters, gazebos, planters, or partitions wherever drawn in the sketch.",
    "- Place every dining table visible in the sketch at its matching position and exact rotation angle (any angle in degrees so tables align with angled wings/walls), with chairs arranged cleanly around each table.",
    "- Every table in `tables[]` MUST have a corresponding clickable 3D table group + floating 2D badge in `html` with the exact same `tableNumber` (1..N).",
    "",
    "VISUAL STYLE GUIDE (inspired by modern warm architectural 3D viewers):",
    "- Background & fog: `#EFECE6`. Floor top: `#FAF8F5` with subtle grid/outline. Tabletops: warm oak `#C69C72`. Metal legs: `#18181B`. Chair cushions: `#27272A`.",
    "- Lighting: `HemisphereLight(0xffffff, 0xd8d0c3, 0.9)` + `DirectionalLight(0xfff9f0, 1.3)` with `PCFSoftShadowMap` (2048x2048) and `ACESFilmicToneMapping`.",
    "- Smooth `OrbitControls` with damping.",
    "",
    "LEAN STANDALONE HTML SCOPE:",
    "- Include `<script src=\"https://cdn.tailwindcss.com\"></script>` and `<script type=\"importmap\">` mapping `\"three\"` to `\"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js\"` and `\"three/addons/\"` to `\"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/\"`.",
    "- Render ONLY the 3D canvas, floating 2D table badges (`code`, `${seats}p`, and `${orderCount}x` when stats arrive), a compact top-right camera preset bar (`Isometric 3D` and `Top-Down (Denah)`), and a compact bottom-left element legend.",
    "- Do NOT include any fake order history, menu, or billing sidebar inside the HTML — the parent React app handles the inspector.",
    "",
    "MANDATORY 2-WAY `postMessage` CONTRACT:",
    "- When a user clicks any table 3D mesh (via raycaster) or its floating badge, call: `window.parent.postMessage({ type: 'SELECT_TABLE', tableNumber }, '*');`.",
    "- Listen to `window.addEventListener('message', (event) => { ... })`:",
    "  * If `event.data?.type === 'HIGHLIGHT_TABLE'`: update `selectedNumber = event.data.tableNumber`, refresh badge highlight styles, and smoothly lerp camera to focus that table.",
    "  * If `event.data?.type === 'SYNC_TABLE_STATS'`: store `event.data.stats` (`Record<number, { orderCount: number }>`) and update each table's floating badge to show `${orderCount}x` and mark its floor ring as occupied when `orderCount > 0`.",
    notesBlock,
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
      responseSchema: FLOOR_PLAN_2_RESPONSE_SCHEMA,
      maxOutputTokens: 65536,
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error("Gemini tidak mengembalikan output JSON + HTML 3D.");
  }

  const parsedJson = JSON.parse(rawText) as unknown;
  const validated = floorPlan2DraftSchema.parse(parsedJson);
  const draft = normalizeFloorPlan2Draft(validated);

  return { draft, modelUsed };
}
