"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { menuItems } from "@/db/schema/menu";
import type { DeleteMenuItemResult, MenuItemFormState } from "./types";
import { deleteUploadThingFile } from "./uploadthing";
import { describeSaveError, parseMenuItemFormData } from "./validation";

const MENU_ITEMS_PATH = "/Dashboard/Menu/Items";

export async function createMenuItemAction(
	_prevState: MenuItemFormState,
	formData: FormData,
): Promise<MenuItemFormState> {
	const parsed = parseMenuItemFormData(formData);
	if (!parsed.ok) {
		return { error: parsed.error };
	}

	try {
		await db.insert(menuItems).values(parsed.data);
	} catch (error) {
		return { error: describeSaveError(error) };
	}

	revalidatePath(MENU_ITEMS_PATH);
	redirect(
		`${MENU_ITEMS_PATH}?${new URLSearchParams({
			notice: `Menu "${parsed.data.name}" berhasil ditambahkan.`,
		}).toString()}`,
	);
}

export async function updateMenuItemAction(
	id: number,
	_prevState: MenuItemFormState,
	formData: FormData,
): Promise<MenuItemFormState> {
	if (!Number.isSafeInteger(id) || id <= 0) {
		return { error: "ID menu tidak valid." };
	}

	const parsed = parseMenuItemFormData(formData);
	if (!parsed.ok) {
		return { error: parsed.error };
	}

	let previousImageKey: string | null = null;
	try {
		const [existing] = await db
			.select({ id: menuItems.id, imageKey: menuItems.imageKey })
			.from(menuItems)
			.where(and(eq(menuItems.id, id), isNull(menuItems.deletedAt)))
			.limit(1);

		if (!existing) {
			throw new Error("Menu item tidak ditemukan.");
		}

		const [updated] = await db
			.update(menuItems)
			.set(parsed.data)
			.where(and(eq(menuItems.id, id), isNull(menuItems.deletedAt)))
			.returning({ id: menuItems.id });

		if (!updated) {
			throw new Error("Menu item tidak ditemukan.");
		}

		previousImageKey = existing.imageKey;
	} catch (error) {
		return { error: describeSaveError(error) };
	}

	if (previousImageKey && previousImageKey !== parsed.data.imageKey) {
		await deleteUploadThingFile(previousImageKey);
	}

	revalidatePath(MENU_ITEMS_PATH);
	revalidatePath(`${MENU_ITEMS_PATH}/${id}/Edit`);
	redirect(
		`${MENU_ITEMS_PATH}?${new URLSearchParams({
			notice: `Menu "${parsed.data.name}" berhasil diperbarui.`,
		}).toString()}`,
	);
}

export async function deleteMenuItemAction(
	id: number,
): Promise<DeleteMenuItemResult> {
	if (!Number.isSafeInteger(id) || id <= 0) {
		return { ok: false, error: "ID menu tidak valid." };
	}

	let deleted:
		| { id: number; name: string; imageKey: string | null }
		| undefined;

	try {
		[deleted] = await db
			.delete(menuItems)
			.where(eq(menuItems.id, id))
			.returning({
				id: menuItems.id,
				name: menuItems.name,
				imageKey: menuItems.imageKey,
			});
	} catch {
		return { ok: false, error: "Gagal menghapus menu. Silakan coba lagi." };
	}

	if (!deleted) {
		return { ok: false, error: "Menu item tidak ditemukan." };
	}

	if (deleted.imageKey) {
		await deleteUploadThingFile(deleted.imageKey);
	}

	revalidatePath(MENU_ITEMS_PATH);
	return { ok: true, message: `Menu "${deleted.name}" berhasil dihapus.` };
}
