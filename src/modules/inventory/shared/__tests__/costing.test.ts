import { describe, expect, it } from "vitest";
import { computeLineCost, computeUnitCost } from "../costing";
import { toMoneyString } from "../decimal";

describe("costing helpers", () => {
	it("computes Rp 5 per gram from 1 kg salt at Rp 5.000", () => {
		const unitCost = computeUnitCost("5000", "1000");
		expect(unitCost.toString()).toBe("5");

		const lineCost = computeLineCost("2", unitCost);
		expect(toMoneyString(lineCost)).toBe("10.00");
	});

	it("keeps six decimal places for very small unit costs", () => {
		expect(computeUnitCost("245000", "12000").toString()).toBe("20.416667");
	});

	it("rejects division by zero", () => {
		expect(() => computeUnitCost("1000", "0")).toThrow(/Kuantitas/);
	});

	it("rejects negative totals", () => {
		expect(() => computeUnitCost("-1", "10")).toThrow(/tidak boleh negatif/);
	});
});
