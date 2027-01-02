import { describe, expect, it } from "vitest";
import type { MenuAddOnCardData } from "../types";
import {
	describeAddOnSaveError,
	filterMenuAddOns,
	parseMenuAddOnFormData,
} from "../validation";

function makeFormData(entries: Record<string, string>): FormData {
	const fd = new FormData();
	for (const [key, value] of Object.entries(entries)) {
		fd.set(key, value);
	}
	return fd;
}

describe("parseMenuAddOnFormData", () => {
	it("parses complete valid form data", () => {
		const fd = makeFormData({
			name: " Extra Espresso Shot ",
			price: "6000",
			sku: " AO-SHOT-01 ",
			description: " Tambahan 1 shot espresso arabika. ",
			sortOrder: "1",
			imageUrl: "https://utfs.io/f/shot123.jpg",
			imageKey: "shot123.jpg",
			isActive: "on",
		});

		expect(parseMenuAddOnFormData(fd)).toEqual({
			ok: true,
			data: {
				name: "Extra Espresso Shot",
				price: 6000,
				sku: "AO-SHOT-01",
				description: "Tambahan 1 shot espresso arabika.",
				sortOrder: 1,
				imageUrl: "https://utfs.io/f/shot123.jpg",
				imageKey: "shot123.jpg",
				isActive: true,
			},
		});
	});

	it("parses minimal form data and clears orphaned imageKey", () => {
		const fd = makeFormData({
			name: "Extra Ice",
			price: "0",
			imageUrl: "",
			imageKey: "orphan-key",
		});

		expect(parseMenuAddOnFormData(fd)).toEqual({
			ok: true,
			data: {
				name: "Extra Ice",
				price: 0,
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
		expect(
			parseMenuAddOnFormData(makeFormData({ name: "  ", price: "5000" })),
		).toEqual({
			ok: false,
			error: "Nama add-on wajib diisi.",
		});

		expect(
			parseMenuAddOnFormData(makeFormData({ name: "Oat Milk", price: "-100" })),
		).toEqual({
			ok: false,
			error: "Harga harus berupa bilangan bulat 0 atau lebih.",
		});

		expect(
			parseMenuAddOnFormData(
				makeFormData({ name: "Oat Milk", price: "8000", sortOrder: "1.2" }),
			),
		).toEqual({
			ok: false,
			error: "Urutan tampil harus berupa bilangan bulat 0 atau lebih.",
		});

		expect(
			parseMenuAddOnFormData(
				makeFormData({
					name: "Oat Milk",
					price: "8000",
					imageUrl: "ftp://example.com/img.png",
				}),
			),
		).toEqual({
			ok: false,
			error: "URL gambar tidak valid.",
		});
	});
});

describe("filterMenuAddOns", () => {
	const sampleAddOns: MenuAddOnCardData[] = [
		{
			id: 1,
			name: "Oat Milk",
			sku: "AO-OAT-01",
			price: 8000,
			description: "Susu oat creamy",
			imageUrl: "https://utfs.io/f/oat.jpg",
			imageKey: "oat.jpg",
			sortOrder: 0,
			isActive: true,
		},
		{
			id: 2,
			name: "Caramel Syrup",
			sku: "AO-SYR-02",
			price: 5000,
			description: null,
			imageUrl: null,
			imageKey: null,
			sortOrder: 1,
			isActive: false,
		},
	];

	it("filters by query on name or SKU and status", () => {
		expect(
			filterMenuAddOns(sampleAddOns, { query: "oat", status: "all" }).map(
				(item) => item.id,
			),
		).toEqual([1]);

		expect(
			filterMenuAddOns(sampleAddOns, { query: "syr-02", status: "all" }).map(
				(item) => item.id,
			),
		).toEqual([2]);

		expect(
			filterMenuAddOns(sampleAddOns, { query: "", status: "active" }).map(
				(item) => item.id,
			),
		).toEqual([1]);

		expect(
			filterMenuAddOns(sampleAddOns, { query: "", status: "inactive" }).map(
				(item) => item.id,
			),
		).toEqual([2]);
	});
});

describe("describeAddOnSaveError", () => {
	it("maps Postgres and known add-on errors", () => {
		expect(
			describeAddOnSaveError(new Error("Add-on tidak ditemukan.")),
		).toBe("Add-on tidak ditemukan.");
		expect(
			describeAddOnSaveError({
				code: "23505",
				message:
					"duplicate key value violates unique constraint menu_add_ons_sku_unique",
			}),
		).toBe("SKU sudah digunakan oleh add-on lain.");
		expect(
			describeAddOnSaveError({
				code: "23505",
				message: "duplicate key",
			}),
		).toBe("Data unik sudah digunakan oleh add-on lain.");
		expect(describeAddOnSaveError(new Error("unexpected"))).toBe(
			"Gagal menyimpan add-on. Silakan coba lagi.",
		);
	});
});
