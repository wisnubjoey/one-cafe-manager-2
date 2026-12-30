import type { BaseUnit } from "../shared";

export type InventoryPurchaseUnitDTO = {
	id: string;
	unitName: string;
	conversionFactor: string;
	isDefault: boolean;
	lastPurchasePrice: string;
};

export type InventoryIngredientDTO = {
	id: string;
	sku: string;
	name: string;
	categoryId: string | null;
	categoryName: string | null;
	baseUnit: BaseUnit;
	currentStock: string;
	averageCostPerBaseUnit: string;
	minStockAlert: string;
	isActive: boolean;
	createdAt: string;
	updatedAt: string;
	purchaseUnits: InventoryPurchaseUnitDTO[];
	hasMovements: boolean;
	stockValue: string;
	defaultPurchaseUnit: InventoryPurchaseUnitDTO | null;
};

export type IngredientFormValues = {
	sku: string;
	name: string;
	categoryId: string | null;
	baseUnit: BaseUnit;
	minStockAlert: string;
	isActive: boolean;
	purchaseUnits: Array<{
		id?: string;
		unitName: string;
		conversionFactor: string;
		isDefault: boolean;
		lastPurchasePrice: string;
	}>;
};
