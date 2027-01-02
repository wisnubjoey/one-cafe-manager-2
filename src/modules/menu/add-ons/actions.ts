"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { menuAddOns } from "@/db/schema/menu";
import { deleteUploadThingFile } from "@/modules/menu/items/uploadthing";
import type { DeleteMenuAddOnResult, MenuAddOnFormState } from "./types";
import { describeAddOnSaveError, parseMenuAddOnFormData } from "./validation";

const MENU_ADD_ONS_PATH = "/Dashboard/Menu/Add-Ons";

export async function createMenuAddOnAction(
	_prevState: MenuAddOnFormState,
	formData: FormData,
): Promise<MenuAddOnFormState> {
	const parsed = parseMenuAddOnFormData(formData);
	if (!parsed.ok) {
		return { error: parsed.error };
	}

	try {
		await db.insert(menuAddOns).values(parsed.data);
	} catch (error) {
		return { error: describeAddOnSaveError(error) };
	}

	revalidatePath(MENU_ADD_ONS_PATH);
	redirect(
		`${MENU_ADD_ONS_PATH}?${new URLSearchParams({
			notice: `Add-on "${parsed.data.name}" berhasil ditambahkan.`,
		}).toString()}`,
	);
}

export async function updateMenuAddOnAction(
	id: number,
	_prevState: MenuAddOnFormState,
	formData: FormData,
): Promise<MenuAddOnFormState> {
	if (!Number.isSafeInteger(id) || id <= 0) {
		return { error: "ID add-on tidak valid." };
	}

	const parsed = parseMenuAddOnFormData(formData);
	if (!parsed.ok) {
		return { error: parsed.error };
	}

	let previousImageKey: string | null = null;
	try {
		const [existing] = await db
			.select({ id: menuAddOns.id, imageKey: menuAddOns.imageKey })
			.from(menuAddOns)
			.where(and(eq(menuAddOns.id, id), isNull(menuAddOns.deletedAt)))
			.limit(1);

		if (!existing) {
			throw new Error("Add-on tidak ditemukan.");
		}

		const [updated] = await db
			.update(menuAddOns)
			.set(parsed.data)
			.where(and(eq(menuAddOns.id, id), isNull(menuAddOns.deletedAt)))
			.returning({ id: menuAddOns.id });

		if (!updated) {
			throw new Error("Add-on tidak ditemukan.");
		}

		previousImageKey = existing.imageKey;
	} catch (error) {
		return { error: describeAddOnSaveError(error) };
	}

	if (previousImageKey && previousImageKey !== parsed.data.imageKey) {
		await deleteUploadThingFile(previousImageKey);
	}

	revalidatePath(MENU_ADD_ONS_PATH);
	revalidatePath(`${MENU_ADD_ONS_PATH}/${id}/Edit`);
	redirect(
		`${MENU_ADD_ONS_PATH}?${new URLSearchParams({
			notice: `Add-on "${parsed.data.name}" berhasil diperbarui.`,
		}).toString()}`,
	);
}

export async function deleteMenuAddOnAction(
	id: number,
): Promise<DeleteMenuAddOnResult> {
	if (!Number.isSafeInteger(id) || id <= 0) {
		return { ok: false, error: "ID add-on tidak valid." };
	}

	let deleted:
		| { id: number; name: string; imageKey: string | null }
		| undefined;

	try {
		[deleted] = await db
			.delete(menuAddOns)
			.where(eq(menuAddOns.id, id))
			.returning({
				id: menuAddOns.id,
				name: menuAddOns.name,
				imageKey: menuAddOns.imageKey,
			});
	} catch {
		return { ok: false, error: "Gagal menghapus add-on. Silakan coba lagi." };
	}

	if (!deleted) {
		return { ok: false, error: "Add-on tidak ditemukan." };
	}

	if (deleted.imageKey) {
		await deleteUploadThingFile(deleted.imageKey);
	}

	revalidatePath(MENU_ADD_ONS_PATH);
	return { ok: true, message: `Add-on "${deleted.name}" berhasil dihapus.` };
}
