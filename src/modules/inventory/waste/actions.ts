"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "../shared";
import { listRecentWaste, recordWaste } from "./service";
import type { WasteRowDTO } from "./types";

const PATHS = [
	"/Dashboard/Inventory/Overview",
	"/Dashboard/Inventory/Ingredients",
	"/Dashboard/Inventory/Waste",
	"/Dashboard/Inventory/Ledger",
];

function revalidate() {
	for (const path of PATHS) revalidatePath(path);
}

export async function recordWasteAction(
	input: unknown,
): Promise<ActionResult<{ id: string }>> {
	try {
		const id = await recordWaste(input);
		revalidate();
		return ok({ id });
	} catch (error) {
		return fail(error);
	}
}

export async function listRecentWasteAction(): Promise<ActionResult<WasteRowDTO[]>> {
	try {
		return ok(await listRecentWaste());
	} catch (error) {
		return fail(error);
	}
}
