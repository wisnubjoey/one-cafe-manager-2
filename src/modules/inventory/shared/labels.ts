import type { LedgerMovementType } from "../ledger/types";

export const MOVEMENT_LABELS: Record<LedgerMovementType, string> = {
	STOCK_IN: "Restock",
	PREP_OUT: "Prep Batch (Out)",
	PREP_IN: "Prep Batch (In)",
	WASTE: "Waste & Loss",
	OPNAME_ADJUSTMENT: "Stock Count",
	SALE_DEDUCTION: "POS Sale",
};

export const MOVEMENT_OPTIONS: Array<{ value: LedgerMovementType | ""; label: string }> = [
	{ value: "", label: "All types" },
	{ value: "STOCK_IN", label: "Restock" },
	{ value: "PREP_OUT", label: "Prep Batch (Out)" },
	{ value: "PREP_IN", label: "Prep Batch (In)" },
	{ value: "WASTE", label: "Waste & Loss" },
	{ value: "OPNAME_ADJUSTMENT", label: "Stock Count" },
	{ value: "SALE_DEDUCTION", label: "POS Sale" },
];

export function movementLabel(type: string) {
	return MOVEMENT_LABELS[type as LedgerMovementType] ?? type;
}

export function movementTone(type: string) {
	if (type === "STOCK_IN" || type === "PREP_IN") return "text-emerald-700";
	if (type === "WASTE" || type === "PREP_OUT" || type === "SALE_DEDUCTION") return "text-red-700";
	return "text-amber-700";
}

export type StockStatus = "out_of_stock" | "low_stock" | "in_stock";

export function getStockStatus(currentStock: string | number, minStockAlert: string | number): StockStatus {
	const current = Number(currentStock);
	const min = Number(minStockAlert);
	if (current <= 0) return "out_of_stock";
	if (current <= min) return "low_stock";
	return "in_stock";
}

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
	out_of_stock: "Out of Stock",
	low_stock: "Low Stock",
	in_stock: "In Stock",
};

export const STOCK_STATUS_TONES: Record<StockStatus, string> = {
	out_of_stock: "bg-red-50 text-red-700 border-red-200",
	low_stock: "bg-amber-50 text-amber-700 border-amber-200",
	in_stock: "bg-emerald-50 text-emerald-700 border-emerald-200",
};
