import { and, asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { inventoryStockMovements, inventoryVendors } from "@/db/schema/inventory";
import { InventoryError } from "../shared";
import type { InventoryVendorDTO, VendorFormValues } from "./types";

export async function listVendors(): Promise<InventoryVendorDTO[]> {
	const rows = await db
		.select({
			id: inventoryVendors.id,
			name: inventoryVendors.name,
			contactPerson: inventoryVendors.contactPerson,
			phone: inventoryVendors.phone,
			notes: inventoryVendors.notes,
			isActive: inventoryVendors.isActive,
			createdAt: inventoryVendors.createdAt,
			updatedAt: inventoryVendors.updatedAt,
			restockCount: count(inventoryStockMovements.id),
		})
		.from(inventoryVendors)
		.leftJoin(
			inventoryStockMovements,
			and(
				eq(inventoryStockMovements.vendorId, inventoryVendors.id),
				eq(inventoryStockMovements.movementType, "STOCK_IN"),
			),
		)
		.groupBy(
			inventoryVendors.id,
			inventoryVendors.name,
			inventoryVendors.contactPerson,
			inventoryVendors.phone,
			inventoryVendors.notes,
			inventoryVendors.isActive,
			inventoryVendors.createdAt,
			inventoryVendors.updatedAt,
		)
		.orderBy(asc(inventoryVendors.name));

	return rows.map((row) => ({
		...row,
		restockCount: Number(row.restockCount ?? 0),
		createdAt: row.createdAt.toISOString(),
		updatedAt: row.updatedAt.toISOString(),
	}));
}

export async function saveVendor(input: VendorFormValues) {
	const name = input.name.trim();
	if (!name) throw new InventoryError("VALIDATION", "Vendor name is required");
	if (name.length > 255) throw new InventoryError("VALIDATION", "Vendor name is too long");

	const values = {
		name,
		contactPerson: input.contactPerson.trim() || null,
		phone: input.phone.trim() || null,
		notes: input.notes.trim() || null,
		isActive: input.isActive,
		updatedAt: new Date(),
	};

	try {
		if (input.id) {
			const [row] = await db
				.update(inventoryVendors)
				.set(values)
				.where(eq(inventoryVendors.id, input.id))
				.returning({ id: inventoryVendors.id });
			if (!row) throw new InventoryError("NOT_FOUND", "Vendor not found");
			return row;
		}
		const [row] = await db.insert(inventoryVendors).values(values).returning({ id: inventoryVendors.id });
		return row;
	} catch (error) {
		const message = error instanceof Error ? error.message : "";
		if (message.includes("inventory_vendors_name_unique")) {
			throw new InventoryError("VALIDATION", "Vendor name is already used");
		}
		throw error;
	}
}

export async function deleteVendor(id: string) {
	const [usage] = await db
		.select({ value: count() })
		.from(inventoryStockMovements)
		.where(eq(inventoryStockMovements.vendorId, id));
	if (Number(usage?.value ?? 0) > 0) {
		throw new InventoryError(
			"VALIDATION",
			"This vendor is used in restock history. Deactivate it instead.",
		);
	}
	const [row] = await db.delete(inventoryVendors).where(eq(inventoryVendors.id, id)).returning({ id: inventoryVendors.id });
	if (!row) throw new InventoryError("NOT_FOUND", "Vendor not found");
	return row;
}
