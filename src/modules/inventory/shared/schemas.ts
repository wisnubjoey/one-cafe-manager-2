import { z } from "zod";
import { BASE_UNITS, type BaseUnit } from "./units";

export const positiveDecimalStringSchema = z
	.string()
	.trim()
	.min(1, "Value is required")
	.refine((value) => /^\d+(\.\d+)?$/.test(value), "Enter a valid number")
	.refine((value) => Number(value) > 0, "Value must be greater than 0");

export const nonNegativeDecimalStringSchema = z
	.string()
	.trim()
	.min(1, "Value is required")
	.refine((value) => /^\d+(\.\d+)?$/.test(value), "Enter a valid number")
	.refine((value) => Number(value) >= 0, "Value cannot be negative");

export const baseUnitSchema = z.enum(BASE_UNITS);

export const purchaseUnitInputSchema = z.object({
	id: z.string().uuid().optional(),
	unitName: z.string().trim().min(1, "Purchase unit name is required").max(128),
	conversionFactor: positiveDecimalStringSchema,
	isDefault: z.boolean().optional().default(false),
	lastPurchasePrice: nonNegativeDecimalStringSchema.optional().default("0"),
});

export type PurchaseUnitInput = z.input<typeof purchaseUnitInputSchema>;

export const ingredientInputSchema = z.object({
	sku: z.string().trim().min(1, "SKU is required").max(64),
	name: z.string().trim().min(1, "Ingredient name is required").max(255),
	categoryId: z.string().uuid().nullable().optional(),
	baseUnit: baseUnitSchema,
	minStockAlert: nonNegativeDecimalStringSchema.default("0"),
	isActive: z.boolean().optional().default(true),
	purchaseUnits: z.array(purchaseUnitInputSchema).min(1, "At least one purchase unit is required"),
});

export type IngredientInput = z.input<typeof ingredientInputSchema>;

export const stockInInputSchema = z.object({
	ingredientId: z.string().uuid("Select an ingredient"),
	purchaseUnitId: z.string().uuid("Select a purchase unit"),
	vendorId: z.string().uuid().nullable().optional(),
	paymentStatus: z.enum(["PAID", "UNPAID"]).optional().default("UNPAID"),
	qtyPurchased: positiveDecimalStringSchema,
	totalPurchasePrice: nonNegativeDecimalStringSchema,
	reference: z.string().trim().max(128).optional(),
	notes: z.string().trim().max(500).optional(),
});

export type StockInInput = z.input<typeof stockInInputSchema>;

export const wasteInputSchema = z.object({
	ingredientId: z.string().uuid("Select an ingredient"),
	qtyBase: positiveDecimalStringSchema,
	reference: z.string().trim().max(128).optional(),
	notes: z.string().trim().max(500).optional(),
});

export type WasteInput = z.input<typeof wasteInputSchema>;

export const prepBatchInputSchema = z.object({
	outputIngredientId: z.string().uuid("Select an output ingredient"),
	outputQty: positiveDecimalStringSchema,
	reference: z.string().trim().max(128).optional(),
	notes: z.string().trim().max(500).optional(),
	inputs: z
		.array(
			z.object({
				ingredientId: z.string().uuid("Select an input ingredient"),
				qtyBase: positiveDecimalStringSchema,
			}),
		)
		.min(1, "At least one input ingredient is required"),
});

export type PrepBatchInput = z.input<typeof prepBatchInputSchema>;

export const opnameLineInputSchema = z.object({
	ingredientId: z.string().uuid(),
	countedQty: nonNegativeDecimalStringSchema,
});

export const opnameInputSchema = z.object({
	notes: z.string().trim().max(500).optional(),
	lines: z.array(opnameLineInputSchema).min(1, "At least one count row is required"),
});

export type OpnameInput = z.input<typeof opnameInputSchema>;

export function normalizeBaseUnit(value: string): BaseUnit {
	return baseUnitSchema.parse(value);
}
