import { describe, expect, it } from "vitest";
import { floorDesigns } from "@/db/schema/floor-plan";
import { SAMPLE_HIGH_FIDELITY_PRESET } from "../sample-html";
import {
  floorPlan2DraftSchema,
  injectIframeErrorBridge,
  normalizeFloorPlan2Draft,
  stripMarkdownHtmlFences,
} from "../schema";

describe("floor-plan-2 schema & HTML helpers", () => {
  it("exposes sceneHtml column mapped to scene_html on floor_designs", () => {
    expect(floorDesigns.sceneHtml.name).toBe("scene_html");
  });

  it("strips markdown html fences cleanly", () => {
    const fenced = "```html\n<!DOCTYPE html><html><head></head><body><script>console.log(1)</script></body></html>\n```";
    expect(stripMarkdownHtmlFences(fenced)).toBe(
      "<!DOCTYPE html><html><head></head><body><script>console.log(1)</script></body></html>"
    );
  });

  it("normalizes tables, deduplicates numbers/elements, and rejects invalid HTML", () => {
    const validHtml =
      "<!DOCTYPE html><html><head></head><body><div id='c'></div><script>const x = 'a very simple threejs placeholder script body that exceeds minimum length requirements cleanly';</script></body></html>" +
      " ".repeat(40);

    const normalized = normalizeFloorPlan2Draft({
      summary: "  W-Shaped Restaurant  ",
      roomWidth: 20,
      roomDepth: 18,
      detectedElements: ["Tembok Biru", "tembok biru", "Pintu Masuk"],
      tables: [
        { tableNumber: 3, shape: "square", seats: 4, x: 1.5, z: -2.25, rotationDeg: 45 },
        { tableNumber: 3, shape: "round", seats: 2, x: -3.1, z: 4.2, rotationDeg: -90 },
      ],
      html: `\`\`\`html\n${validHtml}\n\`\`\``,
    });

    expect(normalized.summary).toBe("W-Shaped Restaurant");
    expect(normalized.detectedElements).toEqual(["Tembok Biru", "Pintu Masuk"]);
    expect(normalized.tables).toHaveLength(2);
    expect(normalized.tables[0].tableNumber).toBe(1);
    expect(normalized.tables[0].code).toBe("M-01");
    expect(normalized.tables[0].rotationDeg).toBe(270);
    expect(normalized.tables[1].tableNumber).toBe(3);
    expect(normalized.html.startsWith("<!DOCTYPE html>")).toBe(true);

    expect(() =>
      normalizeFloorPlan2Draft({
        summary: "Missing script",
        roomWidth: 14,
        roomDepth: 12,
        detectedElements: [],
        tables: [{ tableNumber: 1, shape: "round", seats: 2, x: 0, z: 0, rotationDeg: 0 }],
        html: `<html><body>${"x".repeat(220)}</body></html>`,
      })
    ).toThrow();
  });

  it("injects iframe error bridge once and remains idempotent", () => {
    const base = "<!DOCTYPE html><html><head><title>Test</title></head><body><script></script></body></html>";
    const once = injectIframeErrorBridge(base);
    expect(once).toContain("FLOOR_3D_ERROR");
    const twice = injectIframeErrorBridge(once);
    expect(twice).toBe(once);
  });

  it("validates SAMPLE_HIGH_FIDELITY_PRESET with 10 spots and postMessage handlers", () => {
    const parsed = floorPlan2DraftSchema.safeParse(SAMPLE_HIGH_FIDELITY_PRESET.draft);
    expect(parsed.success).toBe(true);
    expect(SAMPLE_HIGH_FIDELITY_PRESET.draft.tables).toHaveLength(10);
    expect(SAMPLE_HIGH_FIDELITY_PRESET.draft.html).toContain("SELECT_TABLE");
    expect(SAMPLE_HIGH_FIDELITY_PRESET.draft.html).toContain("SYNC_TABLE_STATS");
  });

  it("handles verbose AI outputs (>80 char detectedElements, >20 items, out-of-range numbers) without throwing", () => {
    const validHtml =
      "<!DOCTYPE html><html><head></head><body><script>const ok = 'threejs scene code long enough to pass validation';</script></body></html>" +
      " ".repeat(120);

    const parsed = floorPlan2DraftSchema.parse({
      summary: "S".repeat(900),
      roomWidth: 120,
      roomDepth: 2,
      detectedElements: Array.from({ length: 25 }, (_, i) =>
        `Elemen sangat panjang nomor ${i + 1}: ${"deskripsi detail ".repeat(8)}`
      ),
      tables: [
        {
          tableNumber: 1,
          code: "CODE-YANG-SANGAT-PANJANG-SEKALI",
          label: "L".repeat(80),
          zone: "Z".repeat(80),
          shape: "square",
          seats: 99,
          x: 2.5,
          z: -1.5,
          rotationDeg: 35,
        },
      ],
      html: validHtml,
    });

    const normalized = normalizeFloorPlan2Draft(parsed);
    expect(normalized.summary.length).toBeLessThanOrEqual(800);
    expect(normalized.roomWidth).toBe(60);
    expect(normalized.roomDepth).toBe(6);
    expect(normalized.detectedElements).toHaveLength(20);
    expect(normalized.detectedElements[0].length).toBeLessThanOrEqual(100);
    expect(normalized.tables[0].code.length).toBeLessThanOrEqual(24);
    expect(normalized.tables[0].label.length).toBeLessThanOrEqual(60);
    expect(normalized.tables[0].zone.length).toBeLessThanOrEqual(60);
    expect(normalized.tables[0].seats).toBe(20);
  });
});
