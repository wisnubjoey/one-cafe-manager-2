import { and, asc, count, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import {
	inventoryCategories,
	inventoryIngredients,
	inventoryPurchaseUnits,
	inventoryStockMovements,
} from "@/db/schema/inventory";
import {
	computeLineCost,
	getBaseUnitLabel,
	InventoryError,
	ingredientInputSchema,
	parseLocaleNumber,
	toConversionString,
	toMoneyString,
	toStockString,
	toUnitCostString,
	type BaseUnit,
} from "../shared";
import type { IngredientFormValues, InventoryIngredientDTO } from "./types";

type DbClient = typeof db;
type DbTx = Parameters<Parameters<DbClient["transaction"]>[0]>[0];

function normalizePurchaseUnits(
	baseUnit: BaseUnit,
	purchaseUnits: IngredientFormValues["purchaseUnits"],
) {
	const defaultUnitName = getBaseUnitLabel(baseUnit);
	const normalized = purchaseUnits.map((unit, index) => ({
		id: unit.id,
		unitName: unit.unitName.trim(),
		conversionFactor: toConversionString(
			parseLocaleNumber(unit.conversionFactor),
		),
		isDefault: Boolean(unit.isDefault),
		lastPurchasePrice: toMoneyString(parseLocaleNumber(unit.lastPurchasePrice || "0")),
		sortIndex: index,
	}));

	// Ensure the base 1:1 unit exists and is kept in sync with the base unit.
	const baseIndex = normalized.findIndex(
		(unit) =>
			unit.conversionFactor === "1.0000" &&
			unit.unitName.toLowerCase() === defaultUnitName.toLowerCase(),
	);

	if (baseIndex === -1) {
		normalized.unshift({
			id: undefined,
			unitName: defaultUnitName,
			conversionFactor: "1.0000",
			isDefault: false,
			lastPurchasePrice: "0.00",
			sortIndex: -1,
		});
	} else {
		normalized[baseIndex] = {
			...normalized[baseIndex],
			unitName: defaultUnitName,
			conversionFactor: "1.0000",
		};
	}

	const names = new Set<string>();
	let defaultCount = 0;
	for (const unit of normalized) {
		const key = unit.unitName.toLowerCase();
		if (names.has(key)) {
			throw new InventoryError(
				"VALIDATION",
				`Nama satuan beli "${unit.unitName}" duplikat`,
			);
		}
		names.add(key);
		if (!parseLocaleNumber(unit.conversionFactor).gt(0)) {
			throw new InventoryError(
				"VALIDATION",
				`Faktor konversi "${unit.unitName}" harus lebih besar dari 0`,
			);
		}
		if (unit.isDefault) defaultCount += 1;
	}

	if (defaultCount === 0) {
		normalized[0] = { ...normalized[0], isDefault: true };
	} else if (defaultCount > 1) {
		throw new InventoryError(
			"VALIDATION",
			"Pilih hanya satu satuan beli default",
		);
	}

	return normalized.map(({ sortIndex, ...unit }) => {
		void sortIndex;
		return unit;
	});
}

function toDTO(
	row: typeof inventoryIngredients.$inferSelect & {
		purchaseUnits: (typeof inventoryPurchaseUnits.$inferSelect)[];
		category?: typeof inventoryCategories.$inferSelect | null;
	},
	movementCount: number,
): InventoryIngredientDTO {
	const purchaseUnits = row.purchaseUnits
		.slice()
		.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.unitName.localeCompare(b.unitName))
		.map((unit) => ({
			id: unit.id,
			unitName: unit.unitName,
			conversionFactor: toConversionString(unit.conversionFactor),
			isDefault: unit.isDefault,
			lastPurchasePrice: toMoneyString(unit.lastPurchasePrice),
		}));

	const defaultPurchaseUnit =
		purchaseUnits.find((unit) => unit.isDefault) ?? purchaseUnits[0] ?? null;

	return {
		id: row.id,
		sku: row.sku,
		name: row.name,
		categoryId: row.categoryId ?? null,
		categoryName: row.category?.name ?? null,
		baseUnit: row.baseUnit,
		currentStock: toStockString(row.currentStock),
		averageCostPerBaseUnit: toUnitCostString(row.averageCostPerBaseUnit),
		minStockAlert: toStockString(row.minStockAlert),
		isActive: row.isActive,
		createdAt: row.createdAt.toISOString(),
		updatedAt: row.updatedAt.toISOString(),
		purchaseUnits,
		hasMovements: movementCount > 0,
		stockValue: toMoneyString(
			computeLineCost(row.currentStock, row.averageCostPerBaseUnit),
		),
		defaultPurchaseUnit,
	};
}

async function getMovementCountMap(
	client: DbClient | DbTx,
	ingredientIds: string[],
) {
	if (ingredientIds.length === 0) return new Map<string, number>();
	const rows = await client
		.select({
			ingredientId: inventoryStockMovements.ingredientId,
			value: count(),
		})
		.from(inventoryStockMovements)
		.where(inArray(inventoryStockMovements.ingredientId, ingredientIds))
		.groupBy(inventoryStockMovements.ingredientId);

	return new Map(rows.map((row) => [row.ingredientId, Number(row.value)]));
}

async function assertSkuUnique(
	client: DbClient | DbTx,
	sku: string,
	excludeId?: string,
) {
	const rows = await client
		.select({ id: inventoryIngredients.id })
		.from(inventoryIngredients)
		.where(
			excludeId
				? and(eq(inventoryIngredients.sku, sku), ne(inventoryIngredients.id, excludeId))
				: eq(inventoryIngredients.sku, sku),
		)
		.limit(1);
	if (rows[0]) {
		throw new InventoryError("CONFLICT", `SKU "${sku}" sudah digunakan`);
	}
}

export async function listIngredients(): Promise<InventoryIngredientDTO[]> {
	const rows = await db.query.inventoryIngredients.findMany({
		with: { purchaseUnits: true, category: true },
		orderBy: [asc(inventoryIngredients.name)],
	});
	const movementMap = await getMovementCountMap(
		db,
		rows.map((row) => row.id),
	);
	return rows.map((row) => toDTO(row, movementMap.get(row.id) ?? 0));
}

export async function getIngredientById(id: string) {
	const row = await db.query.inventoryIngredients.findFirst({
		where: eq(inventoryIngredients.id, id),
		with: { purchaseUnits: true, category: true },
	});
	if (!row) throw new InventoryError("NOT_FOUND", "Ingredient not found");
	const movementMap = await getMovementCountMap(db, [id]);
	return toDTO(row, movementMap.get(id) ?? 0);
}

export async function createIngredient(input: unknown) {
	const parsed = ingredientInputSchema.parse(input);
	const purchaseUnits = normalizePurchaseUnits(
		parsed.baseUnit,
		(parsed.purchaseUnits ?? []).map((unit) => ({
			id: unit.id,
			unitName: unit.unitName,
			conversionFactor: unit.conversionFactor,
			isDefault: unit.isDefault ?? false,
			lastPurchasePrice: unit.lastPurchasePrice ?? "0",
		})),
	);

	const ingredient = await db.transaction(async (tx) => {
		await assertSkuUnique(tx, parsed.sku);

		const [created] = await tx
			.insert(inventoryIngredients)
			.values({
				sku: parsed.sku,
				name: parsed.name,
				categoryId: parsed.categoryId || null,
				baseUnit: parsed.baseUnit,
				minStockAlert: toStockString(parseLocaleNumber(parsed.minStockAlert)),
				isActive: parsed.isActive ?? true,
			})
			.returning();

		await tx.insert(inventoryPurchaseUnits).values(
			purchaseUnits.map((unit) => ({
				ingredientId: created.id,
				unitName: unit.unitName,
				conversionFactor: unit.conversionFactor,
				isDefault: unit.isDefault,
				lastPurchasePrice: unit.lastPurchasePrice,
			})),
		);

		return created;
	});

	return getIngredientById(ingredient.id);
}

export async function updateIngredient(id: string, input: unknown) {
	const parsed = ingredientInputSchema.parse(input);

	await db.transaction(async (tx) => {
		const [existing] = await tx
			.select()
			.from(inventoryIngredients)
			.where(eq(inventoryIngredients.id, id))
			.limit(1);
		if (!existing) {
			throw new InventoryError("NOT_FOUND", "Ingredient not found");
		}

		await assertSkuUnique(tx, parsed.sku, id);

		const [movement] = await tx
			.select({ value: count() })
			.from(inventoryStockMovements)
			.where(eq(inventoryStockMovements.ingredientId, id));
		const hasMovements = Number(movement?.value ?? 0) > 0;

		if (hasMovements && existing.baseUnit !== parsed.baseUnit) {
			throw new InventoryError(
				"IMMUTABLE",
				"Base unit cannot be changed because this ingredient already has stock history",
			);
		}

		const effectiveBaseUnit = hasMovements ? existing.baseUnit : parsed.baseUnit;
		const purchaseUnits = normalizePurchaseUnits(
			effectiveBaseUnit,
			(parsed.purchaseUnits ?? []).map((unit) => ({
				id: unit.id,
				unitName: unit.unitName,
				conversionFactor: unit.conversionFactor,
				isDefault: unit.isDefault ?? false,
				lastPurchasePrice: unit.lastPurchasePrice ?? "0",
			})),
		);

		await tx
			.update(inventoryIngredients)
			.set({
				sku: parsed.sku,
				name: parsed.name,
				categoryId: parsed.categoryId || null,
				baseUnit: effectiveBaseUnit,
				minStockAlert: toStockString(parseLocaleNumber(parsed.minStockAlert)),
				isActive: parsed.isActive ?? true,
				updatedAt: new Date(),
			})
			.where(eq(inventoryIngredients.id, id));

		const existingUnits = await tx
			.select({ id: inventoryPurchaseUnits.id })
			.from(inventoryPurchaseUnits)
			.where(eq(inventoryPurchaseUnits.ingredientId, id));
		const existingIds = new Set(existingUnits.map((unit) => unit.id));
		const incomingIds = new Set(
			purchaseUnits.map((unit) => unit.id).filter((value): value is string => Boolean(value)),
		);

		const toDelete = [...existingIds].filter((unitId) => !incomingIds.has(unitId));
		if (toDelete.length > 0) {
			// If a unit was used in movements, FK is set null on movement rows, so deleting is safe.
			await tx
				.delete(inventoryPurchaseUnits)
				.where(inArray(inventoryPurchaseUnits.id, toDelete));
		}

		for (const unit of purchaseUnits) {
			if (unit.id && existingIds.has(unit.id)) {
				await tx
					.update(inventoryPurchaseUnits)
					.set({
						unitName: unit.unitName,
						conversionFactor: unit.conversionFactor,
						isDefault: unit.isDefault,
						lastPurchasePrice: unit.lastPurchasePrice,
						updatedAt: new Date(),
					})
					.where(eq(inventoryPurchaseUnits.id, unit.id));
			} else {
				await tx.insert(inventoryPurchaseUnits).values({
					ingredientId: id,
					unitName: unit.unitName,
					conversionFactor: unit.conversionFactor,
					isDefault: unit.isDefault,
					lastPurchasePrice: unit.lastPurchasePrice,
				});
			}
		}
	});

	return getIngredientById(id);
}

export async function deleteIngredient(id: string) {
	const [movement] = await db
		.select({ value: count() })
		.from(inventoryStockMovements)
		.where(eq(inventoryStockMovements.ingredientId, id));
	if (Number(movement?.value ?? 0) > 0) {
		throw new InventoryError(
			"CONFLICT",
			"This ingredient has stock history. Deactivate it instead.",
		);
	}

	const [deleted] = await db
		.delete(inventoryIngredients)
		.where(eq(inventoryIngredients.id, id))
		.returning({ id: inventoryIngredients.id });
	if (!deleted) throw new InventoryError("NOT_FOUND", "Ingredient not found");
	return deleted;
}
