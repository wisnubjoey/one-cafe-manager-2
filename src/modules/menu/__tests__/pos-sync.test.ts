import { describe, expect, it } from "vitest";
import {
	findUnsyncedPosMenuItems,
	normalizeMenuTitle,
	type PosOrderItemRow,
} from "../pos-sync";

function makeRow(
	overrides: Partial<PosOrderItemRow> & Pick<PosOrderItemRow, "id" | "orderId" | "title">,
): PosOrderItemRow {
	return {
		quantity: 1,
		price: 20000,
		orderedAt: new Date("2026-12-29T10:00:00.000Z"),
		...overrides,
	};
}

describe("normalizeMenuTitle", () => {
	it("trims, collapses whitespace, and lowercases titles", () => {
		expect(normalizeMenuTitle("  Es   Teh   Manis  ")).toBe("es teh manis");
	});
});

describe("findUnsyncedPosMenuItems", () => {
	it("filters out items already present in menu_items regardless of case or spacing", () => {
		const rows: PosOrderItemRow[] = [
			makeRow({ id: 1, orderId: "ord-1", title: "  Nasi   Goreng ", price: 25000 }),
			makeRow({ id: 2, orderId: "ord-1", title: "Matcha Latte", price: 32000 }),
		];

		const result = findUnsyncedPosMenuItems(rows, ["nasi goreng"]);
		expect(result).toHaveLength(1);
		expect(result[0]?.title).toBe("Matcha Latte");
		expect(result[0]?.key).toBe("matcha latte");
	});

	it("aggregates distinct orderCount, totalQuantity, and latest display title", () => {
		const rows: PosOrderItemRow[] = [
			makeRow({
				id: 3,
				orderId: "ord-2",
				title: "Es Kopi Susu",
				quantity: 2,
				price: 28000,
				orderedAt: new Date("2026-12-29T12:00:00.000Z"),
			}),
			makeRow({
				id: 2,
				orderId: "ord-2",
				title: "es kopi susu",
				quantity: 1,
				price: 28000,
				orderedAt: new Date("2026-12-29T12:00:00.000Z"),
			}),
			makeRow({
				id: 1,
				orderId: "ord-1",
				title: "ES KOPI  SUSU",
				quantity: 3,
				price: 25000,
				orderedAt: new Date("2026-12-29T09:00:00.000Z"),
			}),
		];

		const result = findUnsyncedPosMenuItems(rows, []);
		expect(result).toHaveLength(1);
		expect(result[0]).toEqual({
			key: "es kopi susu",
			title: "Es Kopi Susu",
			latestPrice: 28000,
			orderCount: 2,
			totalQuantity: 6,
			lastOrderedAt: "2026-12-29T12:00:00.000Z",
		});
	});

	it("falls back to latest positive price when newest order has price 0, and 0 if all are 0", () => {
		const rows: PosOrderItemRow[] = [
			makeRow({
				id: 4,
				orderId: "ord-4",
				title: "Butter Croissant",
				price: 0,
				orderedAt: new Date("2026-12-29T14:00:00.000Z"),
			}),
			makeRow({
				id: 3,
				orderId: "ord-3",
				title: "Butter Croissant",
				price: 25000,
				orderedAt: new Date("2026-12-29T11:00:00.000Z"),
			}),
			makeRow({
				id: 2,
				orderId: "ord-2",
				title: "Air Mineral",
				price: 0,
				orderedAt: new Date("2026-12-29T13:00:00.000Z"),
			}),
		];

		const result = findUnsyncedPosMenuItems(rows, []);
		expect(result.map((item) => [item.title, item.latestPrice])).toEqual([
			["Butter Croissant", 25000],
			["Air Mineral", 0],
		]);
	});

	it("ignores empty or whitespace-only titles", () => {
		const rows: PosOrderItemRow[] = [
			makeRow({ id: 1, orderId: "ord-1", title: "   ", price: 10000 }),
			makeRow({ id: 2, orderId: "ord-1", title: "", price: 10000 }),
		];

		expect(findUnsyncedPosMenuItems(rows, [])).toEqual([]);
	});
});
