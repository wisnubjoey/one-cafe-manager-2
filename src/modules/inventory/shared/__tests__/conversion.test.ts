import { describe, expect, it } from "vitest";
import { convertToBase } from "../conversion";

describe("convertToBase", () => {
	it("converts 2 Slop of 50 pcs into 100 pcs", () => {
		expect(convertToBase("2", "50").toString()).toBe("100");
	});

	it("converts 2 cartons of 12000 ml into 24000 ml", () => {
		expect(convertToBase("2", "12000").toString()).toBe("24000");
	});

	it("keeps fractional stock quantities", () => {
		expect(convertToBase("0.5", "1000").toString()).toBe("500");
		expect(convertToBase("0.3333", "3").toString()).toBe("0.9999");
	});

	it("rejects zero or negative conversion factors", () => {
		expect(() => convertToBase("1", "0")).toThrow(/Faktor konversi/);
		expect(() => convertToBase("1", "-5")).toThrow(/Faktor konversi/);
	});

	it("rejects negative quantities", () => {
		expect(() => convertToBase("-1", "50")).toThrow(/tidak boleh negatif/);
	});
});
