import { describe, expect, it } from "vitest";
import type { MenuCategoryListItem } from "../types";
import {
	describeCategorySaveError,
	filterMenuCategories,
	parseMenuCategoryInput,
	slugifyCategoryName,
} from "../validation";

describe("slugifyCategoryName", () => {
	it("converts names to URL-safe lowercase slugs", () => {
		expect(slugifyCategoryName("Signature Coffee")).toBe("signature-coffee");
		expect(slugifyCategoryName("  Café & Pastry!  ")).toBe("cafe-pastry");
		expect(slugifyCategoryName("Minuman   Dingin---2025")).toBe(
			"minuman-dingin-2025",
		);
	});

	it("falls back to kategori when no alphanumeric characters remain", () => {
		expect(slugifyCategoryName("!!!")).toBe("kategori");
	});
});

describe("parseMenuCategoryInput", () => {
	it("parses valid category input", () => {
		expect(
			parseMenuCategoryInput({
				name: " Iced Coffee ",
				description: " Minuman kopi dingin ",
				sortOrder: "2",
				isActive: true,
			}),
		).toEqual({
			ok: true,
			data: {
				name: "Iced Coffee",
				slug: "iced-coffee",
				description: "Minuman kopi dingin",
				sortOrder: 2,
				isActive: true,
			},
		});
	});

	it("defaults blank sortOrder to 0 and empty description to null", () => {
		expect(
			parseMenuCategoryInput({
				name: "Pastry",
				description: "   ",
				sortOrder: "",
				isActive: false,
			}),
		).toEqual({
			ok: true,
			data: {
				name: "Pastry",
				slug: "pastry",
				description: null,
				sortOrder: 0,
				isActive: false,
			},
		});
	});

	it("rejects invalid category inputs", () => {
		expect(
			parseMenuCategoryInput({
				name: "   ",
				description: "",
				sortOrder: "0",
				isActive: true,
			}),
		).toEqual({
			ok: false,
			error: "Nama kategori wajib diisi.",
		});

		expect(
			parseMenuCategoryInput({
				name: "A".repeat(121),
				description: "",
				sortOrder: "0",
				isActive: true,
			}),
		).toEqual({
			ok: false,
			error: "Nama kategori maksimal 120 karakter.",
		});

		expect(
			parseMenuCategoryInput({
				name: "Coffee",
				description: "",
				sortOrder: "-1",
				isActive: true,
			}),
		).toEqual({
			ok: false,
			error: "Urutan tampil harus berupa bilangan bulat 0 atau lebih.",
		});
	});
});

describe("filterMenuCategories", () => {
	const sampleCategories: MenuCategoryListItem[] = [
		{
			id: 1,
			name: "Coffee",
			slug: "coffee",
			description: "Espresso & manual brew",
			sortOrder: 0,
			isActive: true,
			itemCount: 5,
		},
		{
			id: 2,
			name: "Pastry",
			slug: "pastry",
			description: null,
			sortOrder: 1,
			isActive: false,
			itemCount: 0,
		},
	];

	it("filters by name or description case-insensitively", () => {
		expect(filterMenuCategories(sampleCategories, "").map((c) => c.id)).toEqual(
			[1, 2],
		);
		expect(
			filterMenuCategories(sampleCategories, "espresso").map((c) => c.id),
		).toEqual([1]);
		expect(
			filterMenuCategories(sampleCategories, "PASTRY").map((c) => c.id),
		).toEqual([2]);
	});
});

describe("describeCategorySaveError", () => {
	it("maps Postgres and known category errors", () => {
		expect(
			describeCategorySaveError(new Error("Kategori tidak ditemukan.")),
		).toBe("Kategori tidak ditemukan.");
		expect(
			describeCategorySaveError({
				code: "23505",
				message: "duplicate key value violates unique constraint menus_slug_unique",
			}),
		).toBe("Kategori dengan nama serupa sudah ada.");
		expect(
			describeCategorySaveError({
				cause: { code: "23503", message: "foreign key violation" },
			}),
		).toBe("Kategori masih digunakan oleh menu item.");
		expect(describeCategorySaveError(new Error("unknown"))).toBe(
			"Gagal menyimpan kategori. Silakan coba lagi.",
		);
	});
});
