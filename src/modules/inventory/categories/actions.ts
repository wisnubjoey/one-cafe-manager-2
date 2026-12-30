"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "../shared";
import { deleteCategory, saveCategory } from "./service";
import type { CategoryFormValues } from "./types";

const INVENTORY_PATH = "/Dashboard/Inventory";

export async function saveCategoryAction(
	input: CategoryFormValues,
): Promise<ActionResult<{ id: string }>> {
	try {
		const row = await saveCategory(input);
		revalidatePath(INVENTORY_PATH);
		return ok(row);
	} catch (error) {
		return fail(error);
	}
}

export async function deleteCategoryAction(id: string): Promise<ActionResult<{ id: string }>> {
	try {
		const row = await deleteCategory(id);
		revalidatePath(INVENTORY_PATH);
		return ok(row);
	} catch (error) {
		return fail(error);
	}
}
