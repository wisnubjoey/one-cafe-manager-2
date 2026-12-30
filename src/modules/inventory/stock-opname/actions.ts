"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "../shared";
import { createStockOpname, listOpnameDraftLines, listOpnameSessions } from "./service";
import type { OpnameLineDraft, OpnameSessionDTO } from "./types";

const PATHS = [
	"/Dashboard/Inventory/Overview",
	"/Dashboard/Inventory/Ingredients",
	"/Dashboard/Inventory/Stock-Opname",
	"/Dashboard/Inventory/Ledger",
];

function revalidate() {
	for (const path of PATHS) revalidatePath(path);
}

export async function createStockOpnameAction(
	input: unknown,
): Promise<ActionResult<{ id: string; code: string }>> {
	try {
		const data = await createStockOpname(input);
		revalidate();
		return ok(data);
	} catch (error) {
		return fail(error);
	}
}

export async function listOpnameDraftLinesAction(): Promise<ActionResult<OpnameLineDraft[]>> {
	try {
		return ok(await listOpnameDraftLines());
	} catch (error) {
		return fail(error);
	}
}

export async function listOpnameSessionsAction(): Promise<ActionResult<OpnameSessionDTO[]>> {
	try {
		return ok(await listOpnameSessions());
	} catch (error) {
		return fail(error);
	}
}
