export type StockInPreview = {
	ingredientId: string;
	ingredientName: string;
	baseUnit: string;
	purchaseUnitId: string;
	purchaseUnitName: string;
	conversionFactor: string;
	qtyPurchased: string;
	addedBaseQty: string;
	totalPurchasePrice: string;
	incomingUnitCostPerPurchaseUnit: string;
	incomingUnitCostPerBaseUnit: string;
	currentStock: string;
	currentAverageCost: string;
	nextStock: string;
	nextAverageCost: string;
};

export type StockInReceiptDTO = {
	id: string;
	ingredientName: string;
	ingredientSku: string;
	baseUnit: string;
	inputQty: string;
	inputUnitName: string;
	baseQtyDelta: string;
	totalCost: string;
	unitCostSnapshot: string;
	stockAfter: string;
	averageCostAfter: string;
	vendorId: string | null;
	vendorName: string | null;
	paymentStatus: "PAID" | "UNPAID" | null;
	reference: string | null;
	notes: string | null;
	createdAt: string;
};
