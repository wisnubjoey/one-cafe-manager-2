import { getDbErrorCode } from "../shared/utils";
import type {
	MenuCategoryInput,
	MenuCategoryListItem,
	ParsedMenuCategoryInput,
} from "./types";

/** Generates a URL-safe lowercase slug from a category name. */
export function slugifyCategoryName(name: string): string {
	const slug = name
		.trim()
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");

	return slug || "kategori";
}

/** Validates and normalizes category form input for create and update actions. */
export function parseMenuCategoryInput(
	input: MenuCategoryInput,
): { ok: true; data: ParsedMenuCategoryInput } | { ok: false; error: string } {
	const name = String(input.name ?? "").trim();
	if (!name) {
		return { ok: false, error: "Nama kategori wajib diisi." };
	}
	if (name.length > 120) {
		return { ok: false, error: "Nama kategori maksimal 120 karakter." };
	}

	const sortOrderRaw = String(input.sortOrder ?? "").trim();
	const sortOrder = sortOrderRaw === "" ? 0 : Number(sortOrderRaw);
	if (!Number.isInteger(sortOrder) || sortOrder < 0) {
		return {
			ok: false,
			error: "Urutan tampil harus berupa bilangan bulat 0 atau lebih.",
		};
	}

	const description = String(input.description ?? "").trim() || null;
	const isActive = Boolean(input.isActive);

	return {
		ok: true,
		data: {
			name,
			slug: slugifyCategoryName(name),
			description,
			sortOrder,
			isActive,
		},
	};
}

/** Filters categories by case-insensitive search query on name or description. */
export function filterMenuCategories(
	categories: MenuCategoryListItem[],
	query: string,
): MenuCategoryListItem[] {
	const q = query.trim().toLowerCase();
	if (!q) return categories;

	return categories.filter((category) => {
		const matchesName = category.name.toLowerCase().includes(q);
		const matchesDescription =
			category.description?.toLowerCase().includes(q) ?? false;
		return matchesName || matchesDescription;
	});
}

/** Maps category database errors into user-friendly Indonesian messages. */
export function describeCategorySaveError(error: unknown): string {
	if (error instanceof Error && error.message === "Kategori tidak ditemukan.") {
		return error.message;
	}

	const code = getDbErrorCode(error);
	if (code === "23505") {
		return "Kategori dengan nama serupa sudah ada.";
	}
	if (code === "23503") {
		return "Kategori masih digunakan oleh menu item.";
	}

	return "Gagal menyimpan kategori. Silakan coba lagi.";
}
