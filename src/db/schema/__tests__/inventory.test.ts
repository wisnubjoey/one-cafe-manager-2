import { getTableName } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import {
	inventoryBaseUnitEnum,
	inventoryIngredients,
	inventoryIngredientsRelations,
	inventoryMovementTypeEnum,
	inventoryPrepBatchInputs,
	inventoryPrepBatches,
	inventoryPurchaseUnits,
	inventoryStockMovements,
	inventoryStockOpnameLines,
	inventoryStockOpnames,
} from "../inventory";

describe("inventory schema", () => {
	it("registers all inventory tables", () => {
		expect(getTableName(inventoryIngredients)).toBe("inventory_ingredients");
		expect(getTableName(inventoryPurchaseUnits)).toBe(
			"inventory_purchase_units",
		);
		expect(getTableName(inventoryStockMovements)).toBe(
			"inventory_stock_movements",
		);
		expect(getTableName(inventoryPrepBatches)).toBe(
			"inventory_prep_batches",
		);
		expect(getTableName(inventoryPrepBatchInputs)).toBe(
			"inventory_prep_batch_inputs",
		);
		expect(getTableName(inventoryStockOpnames)).toBe(
			"inventory_stock_opnames",
		);
		expect(getTableName(inventoryStockOpnameLines)).toBe(
			"inventory_stock_opname_lines",
		);
	});

	it("defines the base unit and movement type enums", () => {
		expect(inventoryBaseUnitEnum.enumValues).toEqual(["g", "ml", "pcs"]);
		expect(inventoryMovementTypeEnum.enumValues).toEqual([
			"STOCK_IN",
			"PREP_OUT",
			"PREP_IN",
			"WASTE",
			"OPNAME_ADJUSTMENT",
			"SALE_DEDUCTION",
		]);
	});

	it("evaluates relations without circular reference errors", () => {
		expect(inventoryIngredientsRelations).toBeDefined();
	});
});
