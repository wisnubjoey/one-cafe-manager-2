"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "../shared";
import { deleteVendor, saveVendor } from "./service";
import type { VendorFormValues } from "./types";

const INVENTORY_PATH = "/Dashboard/Inventory";

export async function saveVendorAction(input: VendorFormValues): Promise<ActionResult<{ id: string }>> {
	try {
		const row = await saveVendor(input);
		revalidatePath(INVENTORY_PATH);
		return ok(row);
	} catch (error) {
		return fail(error);
	}
}

export async function deleteVendorAction(id: string): Promise<ActionResult<{ id: string }>> {
	try {
		const row = await deleteVendor(id);
		revalidatePath(INVENTORY_PATH);
		return ok(row);
	} catch (error) {
		return fail(error);
	}
}
