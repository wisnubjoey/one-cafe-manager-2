import { NextRequest, NextResponse } from "next/server";
import {
  FloorPlanAiConfigError,
  generateFloorPlanFromSketch,
} from "@/modules/floor-plan/ai-generator";

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const image = formData.get("image");
    const rawNotes = formData.get("notes");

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

    const { layout, modelUsed } = await generateFloorPlanFromSketch({
      imageBuffer,
      mimeType: image.type,
      notes,
    });

    return NextResponse.json(
      { success: true, layout, modelUsed },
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

    console.error("POST /api/floor-plan/generate error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memproses sketch dengan AI.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
