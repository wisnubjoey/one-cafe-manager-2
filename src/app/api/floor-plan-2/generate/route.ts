import { NextRequest, NextResponse } from "next/server";
import { FloorPlanAiConfigError } from "@/modules/floor-plan/ai-generator";
import { generateFloorPlan2Html } from "@/modules/floor-plan-2/ai-generator";
import {
  FLOOR_PLAN_2_MODELS,
  type FloorPlan2Model,
} from "@/modules/floor-plan-2/schema";

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function parseModel(value: FormDataEntryValue | null): FloorPlan2Model | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return FLOOR_PLAN_2_MODELS.find((m) => m === trimmed);
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const image = formData.get("image");
    const rawNotes = formData.get("notes");
    const model = parseModel(formData.get("model"));

    if (!(image instanceof File) || image.size === 0) {
      return NextResponse.json(
        { success: false, message: "File gambar sketch wajib diunggah." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(image.type)) {
      return NextResponse.json(
        {
          success: false,
          message: "Format gambar harus PNG, JPEG, atau WEBP.",
        },
        { status: 400 }
      );
    }

    if (image.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: "Ukuran gambar maksimal 10MB.",
        },
        { status: 400 }
      );
    }

    const notes = typeof rawNotes === "string" ? rawNotes.trim() : "";
    const imageBuffer = Buffer.from(await image.arrayBuffer());

    const { draft, modelUsed } = await generateFloorPlan2Html({
      imageBuffer,
      mimeType: image.type,
      notes,
      model,
    });

    return NextResponse.json(
      { success: true, draft, modelUsed },
      { status: 200 }
    );
  } catch (error: unknown) {
    if (error instanceof FloorPlanAiConfigError) {
      return NextResponse.json(
        {
          success: false,
          code: "MISSING_API_KEY",
          message: error.message,
        },
        { status: 503 }
      );
    }

    console.error("POST /api/floor-plan-2/generate error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memproses sketch menjadi HTML 3D.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
