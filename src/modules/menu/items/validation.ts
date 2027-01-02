import {
	formatRupiah,
	getDbErrorCode,
	getDbErrorDetail,
	isValidHttpUrl,
	parsePositiveIntId,
} from "../shared/utils";
import type {
	MenuItemCardData,
	MenuItemFilterCriteria,
	ParsedMenuItemInput,
} from "./types";

export { formatRupiah, parsePositiveIntId };

/** Validates and normalizes menu item FormData for create and update actions. */
export function parseMenuItemFormData(
	formData: FormData,
): { ok: true; data: ParsedMenuItemInput } | { ok: false; error: string } {
	const name = String(formData.get("name") ?? "").trim();
	if (!name) {
		return { ok: false, error: "Nama menu wajib diisi." };
	}

	const priceRaw = String(formData.get("price") ?? "").trim();
	const price = Number(priceRaw);
	if (!priceRaw || !Number.isInteger(price) || price < 0) {
		return {
			ok: false,
			error: "Harga harus berupa bilangan bulat 0 atau lebih.",
		};
	}

	const sortOrderRaw = String(formData.get("sortOrder") ?? "").trim();
	const sortOrder = sortOrderRaw === "" ? 0 : Number(sortOrderRaw);
	if (!Number.isInteger(sortOrder) || sortOrder < 0) {
		return {
			ok: false,
			error: "Urutan tampil harus berupa bilangan bulat 0 atau lebih.",
		};
	}

	const menuIdRaw = String(formData.get("menuId") ?? "").trim();
	let menuId: number | null = null;
	if (menuIdRaw) {
		menuId = parsePositiveIntId(menuIdRaw);
		if (menuId === null) {
			return { ok: false, error: "Kategori tidak valid." };
		}
	}

	const imageUrlRaw = String(formData.get("imageUrl") ?? "").trim();
	if (imageUrlRaw && !isValidHttpUrl(imageUrlRaw)) {
		return { ok: false, error: "URL gambar tidak valid." };
	}

	const imageKeyRaw = String(formData.get("imageKey") ?? "").trim();
	const imageUrl = imageUrlRaw || null;
	// Clear orphaned key when imageUrl is empty so DB never stores a dangling key.
	const imageKey = imageUrl ? imageKeyRaw || null : null;

	const sku = String(formData.get("sku") ?? "").trim() || null;
	const description = String(formData.get("description") ?? "").trim() || null;
	const activeValue = formData.get("isActive");
	const isActive = activeValue === "on" || activeValue === "true";

	return {
		ok: true,
		data: {
			menuId,
			sku,
			name,
			description,
			imageUrl,
			imageKey,
			price,
			sortOrder,
			isActive,
		},
	};
}

/** Maps database errors into user-friendly Indonesian messages. */
export function describeSaveError(error: unknown): string {
	if (error instanceof Error && error.message === "Menu item tidak ditemukan.") {
		return error.message;
	}
	const detail = getDbErrorDetail(error);
	const code = getDbErrorCode(error);

	if (code === "23505" && detail.includes("sku")) {
		return "SKU sudah digunakan oleh menu lain.";
	}
	if (code === "23505") {
		return "Data unik sudah digunakan oleh menu lain.";
	}
	if (code === "23503") {
		return "Kategori yang dipilih sudah tidak tersedia.";
	}
	return "Gagal menyimpan menu. Silakan coba lagi.";
}

/** Filters menu items by search query (name/SKU), category, and active status. */
export function filterMenuItems(
	items: MenuItemCardData[],
	criteria: MenuItemFilterCriteria,
): MenuItemCardData[] {
	const q = criteria.query.trim().toLowerCase();

	return items.filter((item) => {
		if (q) {
			const matchesName = item.name.toLowerCase().includes(q);
			const matchesSku = item.sku?.toLowerCase().includes(q) ?? false;
			if (!matchesName && !matchesSku) return false;
		}

		if (criteria.categoryId === "uncategorized") {
			if (item.menuId !== null) return false;
		} else if (criteria.categoryId !== "all") {
			if (String(item.menuId ?? "") !== criteria.categoryId) return false;
		}

		if (criteria.status === "active" && !item.isActive) return false;
		if (criteria.status === "inactive" && item.isActive) return false;

		return true;
	});
}
