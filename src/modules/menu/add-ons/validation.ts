import {
	formatRupiah,
	getDbErrorCode,
	getDbErrorDetail,
	isValidHttpUrl,
	parsePositiveIntId,
} from "../shared/utils";
import type {
	MenuAddOnCardData,
	MenuAddOnFilterCriteria,
	ParsedMenuAddOnInput,
} from "./types";

export { formatRupiah, parsePositiveIntId };

/** Validates and normalizes add-on FormData for create and update actions. */
export function parseMenuAddOnFormData(
	formData: FormData,
): { ok: true; data: ParsedMenuAddOnInput } | { ok: false; error: string } {
	const name = String(formData.get("name") ?? "").trim();
	if (!name) {
		return { ok: false, error: "Nama add-on wajib diisi." };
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
export function describeAddOnSaveError(error: unknown): string {
	if (error instanceof Error && error.message === "Add-on tidak ditemukan.") {
		return error.message;
	}
	const detail = getDbErrorDetail(error);
	const code = getDbErrorCode(error);

	if (code === "23505" && detail.includes("sku")) {
		return "SKU sudah digunakan oleh add-on lain.";
	}
	if (code === "23505") {
		return "Data unik sudah digunakan oleh add-on lain.";
	}
	return "Gagal menyimpan add-on. Silakan coba lagi.";
}

/** Filters add-ons by search query (name/SKU) and active status. */
export function filterMenuAddOns(
	addOns: MenuAddOnCardData[],
	criteria: MenuAddOnFilterCriteria,
): MenuAddOnCardData[] {
	const q = criteria.query.trim().toLowerCase();

	return addOns.filter((addOn) => {
		if (q) {
			const matchesName = addOn.name.toLowerCase().includes(q);
			const matchesSku = addOn.sku?.toLowerCase().includes(q) ?? false;
			if (!matchesName && !matchesSku) return false;
		}

		if (criteria.status === "active" && !addOn.isActive) return false;
		if (criteria.status === "inactive" && addOn.isActive) return false;

		return true;
	});
}
