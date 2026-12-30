import { describe, expect, it } from "vitest";
import { formatDateTime, formatIdr, formatIdrUnit, formatNumber, formatQuantity } from "../format";

describe("inventory format helpers", () => {
	it("formats whole rupiah deterministically", () => {
		expect(formatIdr(60000)).toBe("Rp 60.000");
		expect(formatIdr("0")).toBe("Rp 0");
		expect(formatIdr("1250000")).toBe("Rp 1.250.000");
	});

	it("formats rupiah with configured fraction digits", () => {
		expect(formatIdr("1234.5", 2)).toBe("Rp 1.234,50");
	});

	it("formats unit cost with stable minimum/maximum decimals", () => {
		expect(formatIdrUnit("20.5")).toBe("Rp 20,50");
		expect(formatIdrUnit("0.123456")).toBe("Rp 0,123456");
		expect(formatIdrUnit("1000")).toBe("Rp 1.000,00");
	});

	it("formats quantities and numbers without trailing zero noise", () => {
		expect(formatQuantity("24000")).toBe("24.000");
		expect(formatQuantity("1.5")).toBe("1,5");
		expect(formatNumber("1.23456789", 4)).toBe("1,2346");
	});

	it("formats dates deterministically in Asia/Makassar", () => {
		expect(formatDateTime("2026-12-26T00:00:00.000Z")).toBe("26/12/2026, 08.00.00");
	});
});
