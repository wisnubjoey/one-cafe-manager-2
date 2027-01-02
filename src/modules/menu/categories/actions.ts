"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { menuItems, menus } from "@/db/schema/menu";
import { getDbErrorCode } from "../shared/utils";
import type { CategoryMutationResult, MenuCategoryInput } from "./types";
import {
	describeCategorySaveError,
	parseMenuCategoryInput,
} from "./validation";

function revalidateMenuCategoryPaths() {
	revalidatePath("/Dashboard/Menu/Categories");
	revalidatePath("/Dashboard/Menu/Items");
	revalidatePath("/Dashboard/Menu/Items/New");
}

export async function createMenuCategoryAction(
	input: MenuCategoryInput,
): Promise<CategoryMutationResult> {
	const parsed = parseMenuCategoryInput(input);
	if (!parsed.ok) {
		return { ok: false, error: parsed.error };
	}

	try {
		await db.insert(menus).values(parsed.data);
	} catch (error) {
		return { ok: false, error: describeCategorySaveError(error) };
	}

	revalidateMenuCategoryPaths();
	return {
		ok: true,
		message: `Kategori "${parsed.data.name}" berhasil ditambahkan.`,
	};
}

export async function updateMenuCategoryAction(
	id: number,
	input: MenuCategoryInput,
): Promise<CategoryMutationResult> {
	if (!Number.isSafeInteger(id) || id <= 0) {
		return { ok: false, error: "ID kategori tidak valid." };
	}

	const parsed = parseMenuCategoryInput(input);
	if (!parsed.ok) {
		return { ok: false, error: parsed.error };
	}

	try {
		const [updated] = await db
			.update(menus)
			.set(parsed.data)
			.where(and(eq(menus.id, id), isNull(menus.deletedAt)))
			.returning({ id: menus.id });

		if (!updated) {
			throw new Error("Kategori tidak ditemukan.");
		}
	} catch (error) {
		return { ok: false, error: describeCategorySaveError(error) };
	}

	revalidateMenuCategoryPaths();
	return {
		ok: true,
		message: `Kategori "${parsed.data.name}" berhasil diperbarui.`,
	};
}

export async function deleteMenuCategoryAction(
	id: number,
): Promise<CategoryMutationResult> {
	if (!Number.isSafeInteger(id) || id <= 0) {
		return { ok: false, error: "ID kategori tidak valid." };
	}

	try {
		const usedItems = await db
			.select({ id: menuItems.id })
			.from(menuItems)
			.where(eq(menuItems.menuId, id));

		if (usedItems.length > 0) {
			return {
				ok: false,
				error: `Kategori masih digunakan oleh ${usedItems.length} menu item. Pindahkan menu terlebih dahulu atau nonaktifkan kategori.`,
			};
		}

		const [deleted] = await db
			.delete(menus)
			.where(eq(menus.id, id))
			.returning({ id: menus.id, name: menus.name });

		if (!deleted) {
			return { ok: false, error: "Kategori tidak ditemukan." };
		}

		revalidateMenuCategoryPaths();
		return {
			ok: true,
			message: `Kategori "${deleted.name}" berhasil dihapus.`,
		};
	} catch (error) {
		if (getDbErrorCode(error) === "23503") {
			return {
				ok: false,
				error:
					"Kategori masih digunakan oleh menu item. Pindahkan menu terlebih dahulu atau nonaktifkan kategori.",
			};
		}
		return {
			ok: false,
			error: "Gagal menghapus kategori. Silakan coba lagi.",
		};
	}
}
