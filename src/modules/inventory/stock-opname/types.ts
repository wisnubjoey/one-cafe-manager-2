export type OpnameLineDraft = {
	ingredientId: string;
	ingredientName: string;
	ingredientSku: string;
	baseUnit: string;
	systemQty: string;
	countedQty: string;
	unitCostSnapshot: string;
};

export type OpnameSessionDTO = {
	id: string;
	code: string;
	notes: string | null;
	createdAt: string;
	lineCount: number;
	adjustedCount: number;
	totalAdjustmentValue: string;
};
