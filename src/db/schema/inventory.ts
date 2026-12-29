import { relations, sql } from "drizzle-orm";
import {
	boolean,
	check,
	foreignKey,
	index,
	numeric,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";

/**
 * Fundamental measurement categories. Every ingredient stores its stock in
 * one of these immutable base units.
 */
export const inventoryBaseUnitEnum = pgEnum("inventory_base_unit", [
	"g",
	"ml",
	"pcs",
]);

export const inventoryPaymentStatusEnum = pgEnum("inventory_payment_status", [
	"PAID",
	"UNPAID",
]);


/**
 * `SALE_DEDUCTION` is reserved for the future POS integration. It is included
 * now so the ledger contract does not need another enum migration later.
 */
export const inventoryMovementTypeEnum = pgEnum("inventory_movement_type", [
	"STOCK_IN",
	"PREP_OUT",
	"PREP_IN",
	"WASTE",
	"OPNAME_ADJUSTMENT",
	"SALE_DEDUCTION",
]);

export const inventoryCategories = pgTable(
	"inventory_categories",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		name: varchar("name", { length: 128 }).notNull(),
		description: text("description"),
		isActive: boolean("is_active").default(true).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		uniqueIndex("inventory_categories_name_unique").on(table.name),
		index("inventory_categories_active_idx").on(table.isActive),
	],
);

export const inventoryVendors = pgTable(
	"inventory_vendors",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		name: varchar("name", { length: 255 }).notNull(),
		contactPerson: varchar("contact_person", { length: 255 }),
		phone: varchar("phone", { length: 64 }),
		notes: text("notes"),
		isActive: boolean("is_active").default(true).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		uniqueIndex("inventory_vendors_name_unique").on(table.name),
		index("inventory_vendors_active_idx").on(table.isActive),
	],
);

export const inventoryIngredients = pgTable(
	"inventory_ingredients",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		sku: varchar("sku", { length: 64 }).notNull(),
		name: varchar("name", { length: 255 }).notNull(),
		categoryId: uuid("category_id"),
		baseUnit: inventoryBaseUnitEnum("base_unit").notNull(),
		currentStock: numeric("current_stock", { precision: 15, scale: 4 })
			.default("0")
			.notNull(),
		averageCostPerBaseUnit: numeric("average_cost_per_base_unit", {
			precision: 15,
			scale: 6,
		})
			.default("0")
			.notNull(),
		minStockAlert: numeric("min_stock_alert", { precision: 15, scale: 4 })
			.default("0")
			.notNull(),
		isActive: boolean("is_active").default(true).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		foreignKey({
			name: "inventory_ingredients_category_fk",
			columns: [table.categoryId],
			foreignColumns: [inventoryCategories.id],
		}).onDelete("set null"),
		uniqueIndex("inventory_ingredients_sku_unique").on(table.sku),
		index("inventory_ingredients_name_idx").on(table.name),
		index("inventory_ingredients_active_idx").on(table.isActive),
		index("inventory_ingredients_category_idx").on(table.categoryId),
		check(
			"inventory_ingredients_current_stock_non_negative",
			sql`${table.currentStock} >= 0`,
		),
		check(
			"inventory_ingredients_avg_cost_non_negative",
			sql`${table.averageCostPerBaseUnit} >= 0`,
		),
		check(
			"inventory_ingredients_min_stock_non_negative",
			sql`${table.minStockAlert} >= 0`,
		),
	],
);

/**
 * One ingredient can be purchased in several supplier units. The conversion
 * factor always means "how many base units are inside one purchase unit".
 */
export const inventoryPurchaseUnits = pgTable(
	"inventory_purchase_units",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		ingredientId: uuid("ingredient_id").notNull(),
		unitName: varchar("unit_name", { length: 128 }).notNull(),
		conversionFactor: numeric("conversion_factor", {
			precision: 15,
			scale: 4,
		}).notNull(),
		isDefault: boolean("is_default").default(false).notNull(),
		lastPurchasePrice: numeric("last_purchase_price", {
			precision: 15,
			scale: 2,
		})
			.default("0")
			.notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		foreignKey({
			name: "inventory_purchase_units_ingredient_fk",
			columns: [table.ingredientId],
			foreignColumns: [inventoryIngredients.id],
		}).onDelete("cascade"),
		index("inventory_purchase_units_ingredient_idx").on(table.ingredientId),
		uniqueIndex("inventory_purchase_units_name_unique").on(
			table.ingredientId,
			table.unitName,
		),
		// Only one default purchase unit may exist per ingredient.
		uniqueIndex("inventory_purchase_units_one_default")
			.on(table.ingredientId)
			.where(sql`${table.isDefault} = true`),
		check(
			"inventory_purchase_units_factor_positive",
			sql`${table.conversionFactor} > 0`,
		),
		check(
			"inventory_purchase_units_last_price_non_negative",
			sql`${table.lastPurchasePrice} >= 0`,
		),
	],
);

/**
 * Append-only stock ledger. Rows are never updated or deleted: every stock
 * change keeps its own conversion factor and cost snapshot.
 */
export const inventoryStockMovements = pgTable(
	"inventory_stock_movements",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		ingredientId: uuid("ingredient_id").notNull(),
		movementType: inventoryMovementTypeEnum("movement_type").notNull(),
		inputQty: numeric("input_qty", { precision: 15, scale: 4 }).notNull(),
		inputUnitName: varchar("input_unit_name", { length: 128 }).notNull(),
		purchaseUnitId: uuid("purchase_unit_id"),
		vendorId: uuid("vendor_id"),
		paymentStatus: inventoryPaymentStatusEnum("payment_status"),
		conversionFactorSnapshot: numeric("conversion_factor_snapshot", {
			precision: 15,
			scale: 4,
		})
			.default("1")
			.notNull(),
		baseQtyDelta: numeric("base_qty_delta", {
			precision: 15,
			scale: 4,
		}).notNull(),
		totalCost: numeric("total_cost", { precision: 15, scale: 2 })
			.default("0")
			.notNull(),
		unitCostSnapshot: numeric("unit_cost_snapshot", {
			precision: 15,
			scale: 6,
		})
			.default("0")
			.notNull(),
		stockBefore: numeric("stock_before", { precision: 15, scale: 4 }).notNull(),
		stockAfter: numeric("stock_after", { precision: 15, scale: 4 }).notNull(),
		averageCostAfter: numeric("average_cost_after", {
			precision: 15,
			scale: 6,
		}).notNull(),
		reference: varchar("reference", { length: 128 }),
		notes: text("notes"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		foreignKey({
			name: "inventory_stock_movements_ingredient_fk",
			columns: [table.ingredientId],
			foreignColumns: [inventoryIngredients.id],
		}).onDelete("restrict"),
		foreignKey({
			name: "inventory_stock_movements_purchase_unit_fk",
			columns: [table.purchaseUnitId],
			foreignColumns: [inventoryPurchaseUnits.id],
		}).onDelete("set null"),
		foreignKey({
			name: "inventory_stock_movements_vendor_fk",
			columns: [table.vendorId],
			foreignColumns: [inventoryVendors.id],
		}).onDelete("set null"),
		index("inventory_stock_movements_ingredient_created_idx").on(
			table.ingredientId,
			table.createdAt,
		),
		index("inventory_stock_movements_type_created_idx").on(
			table.movementType,
			table.createdAt,
		),
		index("inventory_stock_movements_purchase_unit_idx").on(
			table.purchaseUnitId,
		),
		check(
			"inventory_stock_movements_input_qty_positive",
			sql`${table.inputQty} > 0`,
		),
		check(
			"inventory_stock_movements_factor_positive",
			sql`${table.conversionFactorSnapshot} > 0`,
		),
		check(
			"inventory_stock_movements_delta_non_zero",
			sql`${table.baseQtyDelta} <> 0`,
		),
		check(
			"inventory_stock_movements_total_cost_non_negative",
			sql`${table.totalCost} >= 0`,
		),
		check(
			"inventory_stock_movements_unit_cost_non_negative",
			sql`${table.unitCostSnapshot} >= 0`,
		),
		check(
			"inventory_stock_movements_stock_before_non_negative",
			sql`${table.stockBefore} >= 0`,
		),
		check(
			"inventory_stock_movements_stock_after_non_negative",
			sql`${table.stockAfter} >= 0`,
		),
		check(
			"inventory_stock_movements_avg_cost_non_negative",
			sql`${table.averageCostAfter} >= 0`,
		),
	],
);

/**
 * A prep/production batch consumes one or more ingredients and produces a
 * single output ingredient (for example: raw coffee beans -> ground coffee).
 */
export const inventoryPrepBatches = pgTable(
	"inventory_prep_batches",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		batchCode: varchar("batch_code", { length: 64 }).notNull(),
		outputIngredientId: uuid("output_ingredient_id").notNull(),
		outputQty: numeric("output_qty", { precision: 15, scale: 4 }).notNull(),
		inputTotalCost: numeric("input_total_cost", { precision: 15, scale: 2 })
			.default("0")
			.notNull(),
		outputUnitCost: numeric("output_unit_cost", {
			precision: 15,
			scale: 6,
		})
			.default("0")
			.notNull(),
		notes: text("notes"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		foreignKey({
			name: "inventory_prep_batches_output_fk",
			columns: [table.outputIngredientId],
			foreignColumns: [inventoryIngredients.id],
		}).onDelete("restrict"),
		uniqueIndex("inventory_prep_batches_code_unique").on(table.batchCode),
		index("inventory_prep_batches_output_idx").on(table.outputIngredientId),
		check(
			"inventory_prep_batches_output_qty_positive",
			sql`${table.outputQty} > 0`,
		),
		check(
			"inventory_prep_batches_input_cost_non_negative",
			sql`${table.inputTotalCost} >= 0`,
		),
		check(
			"inventory_prep_batches_output_cost_non_negative",
			sql`${table.outputUnitCost} >= 0`,
		),
	],
);

export const inventoryPrepBatchInputs = pgTable(
	"inventory_prep_batch_inputs",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		batchId: uuid("batch_id").notNull(),
		ingredientId: uuid("ingredient_id").notNull(),
		quantityBase: numeric("quantity_base", {
			precision: 15,
			scale: 4,
		}).notNull(),
		unitCostSnapshot: numeric("unit_cost_snapshot", {
			precision: 15,
			scale: 6,
		}).notNull(),
		totalCost: numeric("total_cost", { precision: 15, scale: 2 }).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		foreignKey({
			name: "inventory_prep_batch_inputs_batch_fk",
			columns: [table.batchId],
			foreignColumns: [inventoryPrepBatches.id],
		}).onDelete("cascade"),
		foreignKey({
			name: "inventory_prep_batch_inputs_ingredient_fk",
			columns: [table.ingredientId],
			foreignColumns: [inventoryIngredients.id],
		}).onDelete("restrict"),
		index("inventory_prep_batch_inputs_batch_idx").on(table.batchId),
		index("inventory_prep_batch_inputs_ingredient_idx").on(
			table.ingredientId,
		),
		uniqueIndex("inventory_prep_batch_inputs_unique").on(
			table.batchId,
			table.ingredientId,
		),
		check(
			"inventory_prep_batch_inputs_qty_positive",
			sql`${table.quantityBase} > 0`,
		),
		check(
			"inventory_prep_batch_inputs_unit_cost_non_negative",
			sql`${table.unitCostSnapshot} >= 0`,
		),
		check(
			"inventory_prep_batch_inputs_total_cost_non_negative",
			sql`${table.totalCost} >= 0`,
		),
	],
);

/**
 * Stock opname header. Lines keep a snapshot of system vs counted quantities
 * so the audit trail remains readable after future stock changes.
 */
export const inventoryStockOpnames = pgTable(
	"inventory_stock_opnames",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		code: varchar("code", { length: 64 }).notNull(),
		notes: text("notes"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		uniqueIndex("inventory_stock_opnames_code_unique").on(table.code),
		index("inventory_stock_opnames_created_idx").on(table.createdAt),
	],
);

export const inventoryStockOpnameLines = pgTable(
	"inventory_stock_opname_lines",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		opnameId: uuid("opname_id").notNull(),
		ingredientId: uuid("ingredient_id").notNull(),
		systemQty: numeric("system_qty", { precision: 15, scale: 4 }).notNull(),
		countedQty: numeric("counted_qty", { precision: 15, scale: 4 }).notNull(),
		deltaQty: numeric("delta_qty", { precision: 15, scale: 4 }).notNull(),
		unitCostSnapshot: numeric("unit_cost_snapshot", {
			precision: 15,
			scale: 6,
		}).notNull(),
		// Absolute value of the adjustment: abs(deltaQty) * unitCostSnapshot.
		totalCost: numeric("total_cost", { precision: 15, scale: 2 }).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		foreignKey({
			name: "inventory_stock_opname_lines_opname_fk",
			columns: [table.opnameId],
			foreignColumns: [inventoryStockOpnames.id],
		}).onDelete("cascade"),
		foreignKey({
			name: "inventory_stock_opname_lines_ingredient_fk",
			columns: [table.ingredientId],
			foreignColumns: [inventoryIngredients.id],
		}).onDelete("restrict"),
		index("inventory_stock_opname_lines_opname_idx").on(table.opnameId),
		index("inventory_stock_opname_lines_ingredient_idx").on(
			table.ingredientId,
		),
		uniqueIndex("inventory_stock_opname_lines_unique").on(
			table.opnameId,
			table.ingredientId,
		),
		check(
			"inventory_stock_opname_lines_system_qty_non_negative",
			sql`${table.systemQty} >= 0`,
		),
		check(
			"inventory_stock_opname_lines_counted_qty_non_negative",
			sql`${table.countedQty} >= 0`,
		),
		check(
			"inventory_stock_opname_lines_unit_cost_non_negative",
			sql`${table.unitCostSnapshot} >= 0`,
		),
		check(
			"inventory_stock_opname_lines_total_cost_non_negative",
			sql`${table.totalCost} >= 0`,
		),
	],
);

// ---------------------------------------------------------------------------
// Relations
// ---------------------------------------------------------------------------

export const inventoryCategoriesRelations = relations(
	inventoryCategories,
	({ many }) => ({
		ingredients: many(inventoryIngredients),
	}),
);

export const inventoryVendorsRelations = relations(
	inventoryVendors,
	({ many }) => ({
		stockMovements: many(inventoryStockMovements),
	}),
);

export const inventoryIngredientsRelations = relations(
	inventoryIngredients,
	({ one, many }) => ({
		category: one(inventoryCategories, {
			fields: [inventoryIngredients.categoryId],
			references: [inventoryCategories.id],
		}),
		purchaseUnits: many(inventoryPurchaseUnits),
		stockMovements: many(inventoryStockMovements),
		prepBatchesAsOutput: many(inventoryPrepBatches),
		prepBatchInputs: many(inventoryPrepBatchInputs),
		opnameLines: many(inventoryStockOpnameLines),
	}),
);

export const inventoryPurchaseUnitsRelations = relations(
	inventoryPurchaseUnits,
	({ one, many }) => ({
		ingredient: one(inventoryIngredients, {
			fields: [inventoryPurchaseUnits.ingredientId],
			references: [inventoryIngredients.id],
		}),
		stockMovements: many(inventoryStockMovements),
	}),
);

export const inventoryStockMovementsRelations = relations(
	inventoryStockMovements,
	({ one }) => ({
		ingredient: one(inventoryIngredients, {
			fields: [inventoryStockMovements.ingredientId],
			references: [inventoryIngredients.id],
		}),
		purchaseUnit: one(inventoryPurchaseUnits, {
			fields: [inventoryStockMovements.purchaseUnitId],
			references: [inventoryPurchaseUnits.id],
		}),
		vendor: one(inventoryVendors, {
			fields: [inventoryStockMovements.vendorId],
			references: [inventoryVendors.id],
		}),
	}),
);

export const inventoryPrepBatchesRelations = relations(
	inventoryPrepBatches,
	({ one, many }) => ({
		outputIngredient: one(inventoryIngredients, {
			fields: [inventoryPrepBatches.outputIngredientId],
			references: [inventoryIngredients.id],
		}),
		inputs: many(inventoryPrepBatchInputs),
	}),
);

export const inventoryPrepBatchInputsRelations = relations(
	inventoryPrepBatchInputs,
	({ one }) => ({
		batch: one(inventoryPrepBatches, {
			fields: [inventoryPrepBatchInputs.batchId],
			references: [inventoryPrepBatches.id],
		}),
		ingredient: one(inventoryIngredients, {
			fields: [inventoryPrepBatchInputs.ingredientId],
			references: [inventoryIngredients.id],
		}),
	}),
);

export const inventoryStockOpnamesRelations = relations(
	inventoryStockOpnames,
	({ many }) => ({
		lines: many(inventoryStockOpnameLines),
	}),
);

export const inventoryStockOpnameLinesRelations = relations(
	inventoryStockOpnameLines,
	({ one }) => ({
		opname: one(inventoryStockOpnames, {
			fields: [inventoryStockOpnameLines.opnameId],
			references: [inventoryStockOpnames.id],
		}),
		ingredient: one(inventoryIngredients, {
			fields: [inventoryStockOpnameLines.ingredientId],
			references: [inventoryIngredients.id],
		}),
	}),
);

// ---------------------------------------------------------------------------
// Inferred types
// ---------------------------------------------------------------------------

export type InventoryIngredient = typeof inventoryIngredients.$inferSelect;
export type NewInventoryIngredient = typeof inventoryIngredients.$inferInsert;

export type InventoryPurchaseUnit = typeof inventoryPurchaseUnits.$inferSelect;
export type NewInventoryPurchaseUnit =
	typeof inventoryPurchaseUnits.$inferInsert;

export type InventoryStockMovement =
	typeof inventoryStockMovements.$inferSelect;
export type NewInventoryStockMovement =
	typeof inventoryStockMovements.$inferInsert;

export type InventoryPrepBatch = typeof inventoryPrepBatches.$inferSelect;
export type NewInventoryPrepBatch = typeof inventoryPrepBatches.$inferInsert;

export type InventoryPrepBatchInput =
	typeof inventoryPrepBatchInputs.$inferSelect;
export type NewInventoryPrepBatchInput =
	typeof inventoryPrepBatchInputs.$inferInsert;

export type InventoryStockOpname = typeof inventoryStockOpnames.$inferSelect;
export type NewInventoryStockOpname =
	typeof inventoryStockOpnames.$inferInsert;

export type InventoryStockOpnameLine =
	typeof inventoryStockOpnameLines.$inferSelect;
export type NewInventoryStockOpnameLine =
	typeof inventoryStockOpnameLines.$inferInsert;

export type InventoryCategory = typeof inventoryCategories.$inferSelect;
export type NewInventoryCategory = typeof inventoryCategories.$inferInsert;

export type InventoryVendor = typeof inventoryVendors.$inferSelect;
export type NewInventoryVendor = typeof inventoryVendors.$inferInsert;

