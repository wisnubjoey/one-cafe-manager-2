import { describe, expect, it } from "vitest";
import { calculateMovingAverageCost } from "../mac";

describe("calculateMovingAverageCost", () => {
	it("uses incoming unit cost when current stock is zero", () => {
		const result = calculateMovingAverageCost({
			currentStock: "0",
			currentAverageCostPerBaseUnit: "0",
			addedBaseQty: "1000",
			totalPurchasePrice: "5000",
		});

		expect(result.nextStock.toString()).toBe("1000");
		expect(result.incomingUnitCost.toString()).toBe("5");
		expect(result.nextAverageCost.toString()).toBe("5");
	});

	it("computes weighted average across two purchases with different prices", () => {
		const first = calculateMovingAverageCost({
			currentStock: "0",
			currentAverageCostPerBaseUnit: "0",
			addedBaseQty: "1000",
			totalPurchasePrice: "10000",
		});

		const second = calculateMovingAverageCost({
			currentStock: first.nextStock,
			currentAverageCostPerBaseUnit: first.nextAverageCost,
			addedBaseQty: "1000",
			totalPurchasePrice: "14000",
		});

		expect(second.nextStock.toString()).toBe("2000");
		expect(second.nextAverageCost.toString()).toBe("12");
	});

	it("keeps precision for low-cost per-ml items", () => {
		const result = calculateMovingAverageCost({
			currentStock: "0",
			currentAverageCostPerBaseUnit: "0",
			addedBaseQty: "12000",
			totalPurchasePrice: "245000",
		});

		expect(result.incomingUnitCost.toString()).toBe("20.416667");
		expect(result.nextAverageCost.toString()).toBe("20.416667");
	});

	it("rejects zero incoming quantity", () => {
		expect(() =>
			calculateMovingAverageCost({
				currentStock: "0",
				currentAverageCostPerBaseUnit: "0",
				addedBaseQty: "0",
				totalPurchasePrice: "1000",
			}),
		).toThrow(/lebih besar dari 0/);
	});
});
