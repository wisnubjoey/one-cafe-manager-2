export type WasteRowDTO = {
	id: string;
	createdAt: string;
	ingredientName: string;
	ingredientSku: string;
	baseUnit: string;
	qtyBase: string;
	totalCost: string;
	stockAfter: string;
	reference: string | null;
	notes: string | null;
};
