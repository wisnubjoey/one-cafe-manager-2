import type { BaseUnit } from "../shared";

export type LedgerMovementType =
	| "STOCK_IN"
	| "PREP_OUT"
	| "PREP_IN"
	| "WASTE"
	| "OPNAME_ADJUSTMENT"
	| "SALE_DEDUCTION";

export type LedgerRowDTO = {
	id: string;
	createdAt: string;
	ingredientId: string;
	ingredientName: string;
	ingredientSku: string;
	baseUnit: BaseUnit;
	movementType: LedgerMovementType;
	inputQty: string;
	inputUnitName: string;
	conversionFactorSnapshot: string;
	baseQtyDelta: string;
	totalCost: string;
	unitCostSnapshot: string;
	stockBefore: string;
	stockAfter: string;
	averageCostAfter: string;
	reference: string | null;
	notes: string | null;
};

export type LedgerFilters = {
	ingredientId?: string;
	movementType?: LedgerMovementType;
	startDate?: string;
	endDate?: string;
	limit?: number;
	offset?: number;
};

export type LedgerMeta = {
	totalRows: number;
};
