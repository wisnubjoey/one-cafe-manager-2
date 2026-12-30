import { describe, expect, it } from "vitest";
import {
	parseLocaleNumber,
	roundTo,
	toMoneyString,
	toStockString,
	toUnitCostString,
} from "../decimal";

describe("decimal helpers", () => {
	it("rounds using half-up at the requested scale", () => {
		expect(roundTo("1.23445", 4).toString()).toBe("1.2345");
		expect(roundTo("0.0000005", 6).toString()).toBe("0.000001");
	});

	it("formats database values with fixed scales", () => {
		expect(toStockString("100")).toBe("100.0000");
		expect(toUnitCostString("5")).toBe("5.000000");
		expect(toMoneyString("10")).toBe("10.00");
	});

	it("parses Indonesian formatted input", () => {
		expect(parseLocaleNumber("1.234,56").toString()).toBe("1234.56");
		expect(parseLocaleNumber("0,5").toString()).toBe("0.5");
		expect(parseLocaleNumber("Rp 25.000").toString()).toBe("25000");
	});

	it("parses plain decimal input and empty values", () => {
		expect(parseLocaleNumber("1234.56").toString()).toBe("1234.56");
		expect(parseLocaleNumber("").toString()).toBe("0");
		expect(parseLocaleNumber(null).toString()).toBe("0");
	});
});
