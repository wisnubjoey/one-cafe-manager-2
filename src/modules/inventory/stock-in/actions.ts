"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "../shared";
import { listRecentStockIns, previewStockIn, receiveStock } from "./service";
import type { StockInPreview, StockInReceiptDTO } from "./types";

const PATHS = [
	"/Dashboard/Inventory/Overview",
	"/Dashboard/Inventory/Ingredients",
	"/Dashboard/Inventory/Stock-In",
	"/Dashboard/Inventory/Ledger",
	"/Dashboard/Inventory/Vendors",
];

function revalidate() {
	for (const path of PATHS) revalidatePath(path);
}

export async function previewStockInAction(
	input: unknown,
): Promise<ActionResult<StockInPreview>> {
	try {
		return ok(await previewStockIn(input));
	} catch (error) {
		return fail(error);
	}
}

export async function receiveStockAction(
	input: unknown,
): Promise<ActionResult<{ id: string }>> {
	try {
		const id = await receiveStock(input);
		revalidate();
		return ok({ id });
	} catch (error) {
		return fail(error);
	}
}

export async function listRecentStockInsAction(
	filters: { vendorId?: string; startDate?: string; endDate?: string } = {},
): Promise<ActionResult<StockInReceiptDTO[]>> {
	try {
		return ok(await listRecentStockIns(20, filters));
	} catch (error) {
		return fail(error);
	}
}
