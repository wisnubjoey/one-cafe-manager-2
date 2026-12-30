"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
	syncAllPosMenuItems,
	syncSinglePosMenuItem,
} from "./pos-sync";

const MENU_ITEMS_PATH = "/Dashboard/Menu/Items";

function redirectWithParams(params: Record<string, string>): never {
	redirect(`${MENU_ITEMS_PATH}?${new URLSearchParams(params).toString()}`);
}

export async function syncPosItemToMenuAction(formData: FormData) {
	const key = String(formData.get("key") ?? "").trim();
	if (!key) {
		redirectWithParams({ error: "Item menu POS tidak valid." });
	}

	let noticeMessage = "";
	let errorMessage: string | null = null;

	try {
		const result = await syncSinglePosMenuItem(key);
		if (result.synced) {
			noticeMessage = `Menu "${result.itemName}" berhasil disinkronkan ke Dashboard Menu.`;
		} else {
			noticeMessage = "Menu tersebut sudah terdaftar di Dashboard Menu.";
		}
	} catch (error) {
		console.error("Failed to sync POS item to menu:", error);
		errorMessage =
			error instanceof Error && error.message
				? error.message
				: "Gagal menyinkronkan menu POS.";
	}

	if (errorMessage) {
		redirectWithParams({ error: errorMessage });
	}

	revalidatePath(MENU_ITEMS_PATH);
	redirectWithParams({ notice: noticeMessage });
}

export async function syncAllPosItemsToMenuAction() {
	let syncedCount = 0;
	let errorMessage: string | null = null;

	try {
		const result = await syncAllPosMenuItems();
		syncedCount = result.syncedCount;
	} catch (error) {
		console.error("Failed to sync all POS items to menu:", error);
		errorMessage = "Gagal menyinkronkan seluruh menu POS.";
	}

	if (errorMessage) {
		redirectWithParams({ error: errorMessage });
	}

	revalidatePath(MENU_ITEMS_PATH);
	redirectWithParams({
		notice:
			syncedCount > 0
				? `${syncedCount} menu POS berhasil disinkronkan ke Dashboard Menu.`
				: "Semua menu POS sudah sinkron dengan Dashboard Menu.",
	});
}
