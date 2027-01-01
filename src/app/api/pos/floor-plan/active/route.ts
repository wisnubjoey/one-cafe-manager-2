import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { floorDesigns, floorTables } from "@/db/schema/floor-plan";
import { formatTableLabelSnapshot } from "@/modules/floor-plan/schema";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
} as const;

export async function GET(request: NextRequest) {
  try {
    const apiKey = request.headers.get("x-api-key");
    const expectedApiKey = process.env.POS_API_KEY || "pos-secret-123";

    if (apiKey !== expectedApiKey) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized: Invalid or missing x-api-key",
        },
        { status: 401 }
      );
    }

    const activeDesign = await db.query.floorDesigns.findFirst({
      where: eq(floorDesigns.isActive, true),
      with: {
        tables: {
          orderBy: [asc(floorTables.tableNumber)],
        },
      },
    });

    if (!activeDesign) {
      return NextResponse.json(
        {
          success: true,
          active: false,
          design: null,
          tables: [],
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const sceneHtml =
      typeof activeDesign.sceneHtml === "string" &&
      activeDesign.sceneHtml.trim().length > 0
        ? activeDesign.sceneHtml
        : null;

    return NextResponse.json(
      {
        success: true,
        active: true,
        design: {
          id: activeDesign.id,
          version: activeDesign.version,
          name: activeDesign.name,
          roomWidth: activeDesign.roomWidth,
          roomDepth: activeDesign.roomDepth,
          hasSceneHtml: sceneHtml !== null,
          sceneHtml,
          createdAt: activeDesign.createdAt.toISOString(),
        },
        tables: activeDesign.tables.map((t) => ({
          id: t.id,
          tableNumber: t.tableNumber,
          code: t.code,
          label: t.label,
          zone: t.zone,
          shape: t.shape,
          seats: t.seats,
          x: t.posX,
          z: t.posZ,
          rotationDeg: t.rotationDeg,
          snapshotLabel: formatTableLabelSnapshot(
            activeDesign.version,
            t.tableNumber
          ),
        })),
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error: unknown) {
    console.error("GET /api/pos/floor-plan/active error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to fetch active floor plan";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
