"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "../shared";
import { createPrepBatch, listPrepBatches } from "./service";
import type { PrepBatchDTO } from "./types";

const PATHS = [
	"/Dashboard/Inventory/Overview",
	"/Dashboard/Inventory/Ingredients",
	"/Dashboard/Inventory/Prep",
	"/Dashboard/Inventory/Ledger",
];

function revalidate() {
	for (const path of PATHS) revalidatePath(path);
}

export async function createPrepBatchAction(
	input: unknown,
): Promise<ActionResult<{ id: string; batchCode: string }>> {
	try {
		const data = await createPrepBatch(input);
		revalidate();
		return ok(data);
	} catch (error) {
		return fail(error);
	}
}

export async function listPrepBatchesAction(): Promise<ActionResult<PrepBatchDTO[]>> {
	try {
		return ok(await listPrepBatches());
	} catch (error) {
		return fail(error);
	}
}
