export type PrepBatchInputLineDTO = {
	ingredientId: string;
	ingredientName: string;
	baseUnit: string;
	quantityBase: string;
	unitCostSnapshot: string;
	totalCost: string;
};

export type PrepBatchDTO = {
	id: string;
	batchCode: string;
	outputIngredientName: string;
	outputIngredientSku: string;
	baseUnit: string;
	outputQty: string;
	inputTotalCost: string;
	outputUnitCost: string;
	notes: string | null;
	createdAt: string;
	inputs: PrepBatchInputLineDTO[];
};
