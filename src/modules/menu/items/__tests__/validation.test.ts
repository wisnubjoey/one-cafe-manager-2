import { describe, expect, it } from "vitest";
import type { MenuItemCardData } from "../types";
import {
	describeSaveError,
	filterMenuItems,
	formatRupiah,
	parseMenuItemFormData,
	parsePositiveIntId,
} from "../validation";

function makeFormData(entries: Record<string, string>): FormData {
	const fd = new FormData();
	for (const [key, value] of Object.entries(entries)) {
		fd.set(key, value);
	}
	return fd;
}

describe("parsePositiveIntId", () => {
	it("parses valid positive integer strings", () => {
		expect(parsePositiveIntId("1")).toBe(1);
		expect(parsePositiveIntId(" 42 ")).toBe(42);
	});

	it("rejects invalid IDs", () => {
		expect(parsePositiveIntId("")).toBeNull();
		expect(parsePositiveIntId("0")).toBeNull();
		expect(parsePositiveIntId("-5")).toBeNull();
		expect(parsePositiveIntId("1.5")).toBeNull();
		expect(parsePositiveIntId("12abc")).toBeNull();
		expect(parsePositiveIntId(undefined)).toBeNull();
		expect(parsePositiveIntId(null)).toBeNull();
	});
});

describe("parseMenuItemFormData", () => {
	it("parses complete valid form data", () => {
		const fd = makeFormData({
			name: " Iced Matcha Latte ",
			price: "28000",
			menuId: "3",
			sku: " M-MATCHA-01 ",
			description: " Matcha ceremonial dengan susu oat. ",
			sortOrder: "2",
			imageUrl: "https://utfs.io/f/abc123.jpg",
			imageKey: "abc123.jpg",
			isActive: "on",
		});

		const result = parseMenuItemFormData(fd);
		expect(result).toEqual({
			ok: true,
			data: {
				name: "Iced Matcha Latte",
				price: 28000,
				menuId: 3,
				sku: "M-MATCHA-01",
				description: "Matcha ceremonial dengan susu oat.",
				sortOrder: 2,
				imageUrl: "https://utfs.io/f/abc123.jpg",
				imageKey: "abc123.jpg",
				isActive: true,
			},
		});
	});

	it("parses minimal form data and clears orphaned imageKey", () => {
		const fd = makeFormData({
			name: "Americano",
			price: "20000",
			imageUrl: "",
			imageKey: "stale-key",
		});

		const result = parseMenuItemFormData(fd);
		expect(result).toEqual({
			ok: true,
			data: {
				name: "Americano",
				price: 20000,
				menuId: null,
				sku: null,
				description: null,
				sortOrder: 0,
				imageUrl: null,
				imageKey: null,
				isActive: false,
			},
		});
	});

	it("rejects invalid fields", () => {
		expect(parseMenuItemFormData(makeFormData({ name: "   ", price: "1000" }))).toEqual({
			ok: false,
			error: "Nama menu wajib diisi.",
		});

		expect(parseMenuItemFormData(makeFormData({ name: "Tea", price: "-100" }))).toEqual({
			ok: false,
			error: "Harga harus berupa bilangan bulat 0 atau lebih.",
		});

		expect(parseMenuItemFormData(makeFormData({ name: "Tea", price: "10.5" }))).toEqual({
			ok: false,
			error: "Harga harus berupa bilangan bulat 0 atau lebih.",
		});

		expect(
			parseMenuItemFormData(
				makeFormData({ name: "Tea", price: "10000", sortOrder: "-1" }),
			),
		).toEqual({
			ok: false,
			error: "Urutan tampil harus berupa bilangan bulat 0 atau lebih.",
		});

		expect(
			parseMenuItemFormData(
				makeFormData({ name: "Tea", price: "10000", menuId: "abc" }),
			),
		).toEqual({
			ok: false,
			error: "Kategori tidak valid.",
		});

		expect(
			parseMenuItemFormData(
				makeFormData({
					name: "Tea",
					price: "10000",
					imageUrl: "javascript:alert(1)",
				}),
			),
		).toEqual({
			ok: false,
			error: "URL gambar tidak valid.",
		});
	});
});

describe("filterMenuItems", () => {
	const sampleItems: MenuItemCardData[] = [
		{
			id: 1,
			name: "Iced Latte",
			sku: "COF-01",
			price: 25000,
			description: "Espresso dengan susu dingin.",
			imageUrl: "https://utfs.io/f/latte.jpg",
			imageKey: "latte.jpg",
			menuId: 10,
			categoryName: "Coffee",
			sortOrder: 0,
			isActive: true,
		},
		{
			id: 2,
			name: "Croissant Butter",
			sku: "PAS-02",
			price: 22000,
			description: null,
			imageUrl: null,
			imageKey: null,
			menuId: 20,
			categoryName: "Pastry",
			sortOrder: 1,
			isActive: false,
		},
		{
			id: 3,
			name: "Air Mineral",
			sku: null,
			price: 8000,
			description: "Botol 600ml",
			imageUrl: null,
			imageKey: null,
			menuId: null,
			categoryName: null,
			sortOrder: 2,
			isActive: true,
		},
	];

	it("filters by query on name or SKU", () => {
		expect(
			filterMenuItems(sampleItems, {
				query: "latte",
				categoryId: "all",
				status: "all",
			}).map((i) => i.id),
		).toEqual([1]);

		expect(
			filterMenuItems(sampleItems, {
				query: "pas-02",
				categoryId: "all",
				status: "all",
			}).map((i) => i.id),
		).toEqual([2]);
	});

	it("filters by category including uncategorized", () => {
		expect(
			filterMenuItems(sampleItems, {
				query: "",
				categoryId: "10",
				status: "all",
			}).map((i) => i.id),
		).toEqual([1]);

		expect(
			filterMenuItems(sampleItems, {
				query: "",
				categoryId: "uncategorized",
				status: "all",
			}).map((i) => i.id),
		).toEqual([3]);
	});

	it("filters by active status and combined criteria", () => {
		expect(
			filterMenuItems(sampleItems, {
				query: "",
				categoryId: "all",
				status: "inactive",
			}).map((i) => i.id),
		).toEqual([2]);

		expect(
			filterMenuItems(sampleItems, {
				query: "air",
				categoryId: "uncategorized",
				status: "active",
			}).map((i) => i.id),
		).toEqual([3]);
	});
});

describe("formatRupiah & describeSaveError", () => {
	it("formats rupiah values cleanly", () => {
		expect(formatRupiah(0)).toBe("Rp 0");
		expect(formatRupiah(25000)).toBe("Rp 25.000");
		expect(formatRupiah(1250000)).toBe("Rp 1.250.000");
		expect(formatRupiah(-5000)).toBe("-Rp 5.000");
	});

	it("maps Postgres and known save errors", () => {
		expect(describeSaveError(new Error("Menu item tidak ditemukan."))).toBe(
			"Menu item tidak ditemukan.",
		);
		expect(
			describeSaveError({
				code: "23505",
				message: "duplicate key value violates unique constraint menu_items_sku_unique",
			}),
		).toBe("SKU sudah digunakan oleh menu lain.");
		expect(
			describeSaveError({
				cause: { code: "23503", message: "foreign key violation" },
			}),
		).toBe("Kategori yang dipilih sudah tidak tersedia.");
		expect(describeSaveError(new Error("unexpected"))).toBe(
			"Gagal menyimpan menu. Silakan coba lagi.",
		);
	});
});
