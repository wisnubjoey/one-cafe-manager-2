"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "../shared";
import {
	createIngredient,
	deleteIngredient,
	listIngredients,
	updateIngredient,
} from "./service";
import type { IngredientFormValues, InventoryIngredientDTO } from "./types";

const INVENTORY_PATHS = [
	"/Dashboard/Inventory/Ingredients",
	"/Dashboard/Inventory/Overview",
	"/Dashboard/Inventory/Stock-In",
	"/Dashboard/Inventory/Waste",
	"/Dashboard/Inventory/Prep",
	"/Dashboard/Inventory/Stock-Opname",
	"/Dashboard/Inventory/Ledger",
];

function revalidateInventory() {
	for (const path of INVENTORY_PATHS) revalidatePath(path);
}

export async function listIngredientsAction(): Promise<
	ActionResult<InventoryIngredientDTO[]>
> {
	try {
		return ok(await listIngredients());
	} catch (error) {
		return fail(error);
	}
}

export async function saveIngredientAction(
	input: IngredientFormValues & { id?: string },
): Promise<ActionResult<InventoryIngredientDTO>> {
	try {
		const data = input.id
			? await updateIngredient(input.id, input)
			: await createIngredient(input);
		revalidateInventory();
		return ok(data);
	} catch (error) {
		return fail(error);
	}
}

export async function deleteIngredientAction(
	id: string,
): Promise<ActionResult<{ id: string }>> {
	try {
		const data = await deleteIngredient(id);
		revalidateInventory();
		return ok(data);
	} catch (error) {
		return fail(error);
	}
}
