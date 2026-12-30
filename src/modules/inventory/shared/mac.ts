import {
	roundTo,
	toDecimal,
	UNIT_COST_SCALE,
	type DecimalInput,
} from "./decimal";
import { computeUnitCost } from "./costing";

export type MacInput = {
	currentStock: DecimalInput;
	currentAverageCostPerBaseUnit: DecimalInput;
	addedBaseQty: DecimalInput;
	totalPurchasePrice: DecimalInput;
};

export type MacResult = {
	addedBaseQty: ReturnType<typeof toDecimal>;
	previousStock: ReturnType<typeof toDecimal>;
	nextStock: ReturnType<typeof toDecimal>;
	previousAverageCost: ReturnType<typeof toDecimal>;
	nextAverageCost: ReturnType<typeof toDecimal>;
	incomingUnitCost: ReturnType<typeof toDecimal>;
};

/**
 * Compute Moving Average Cost for an incoming stock receipt.
 *
 * Rules:
 * - If current stock is zero or less, the new average is the incoming unit cost.
 * - Otherwise, weighted average by current value + incoming value.
 */
export function calculateMovingAverageCost(input: MacInput): MacResult {
	const previousStock = toDecimal(input.currentStock);
	const previousAverageCost = toDecimal(input.currentAverageCostPerBaseUnit);
	const addedBaseQty = toDecimal(input.addedBaseQty);
	const totalPurchasePrice = toDecimal(input.totalPurchasePrice);

	if (!addedBaseQty.gt(0)) {
		throw new Error("Jumlah masuk harus lebih besar dari 0");
	}
	if (totalPurchasePrice.isNegative()) {
		throw new Error("Total harga beli tidak boleh negatif");
	}
	if (previousStock.isNegative()) {
		throw new Error("Stok saat ini tidak boleh negatif");
	}
	if (previousAverageCost.isNegative()) {
		throw new Error("Harga rata-rata saat ini tidak boleh negatif");
	}

	const incomingUnitCost = computeUnitCost(
		totalPurchasePrice,
		addedBaseQty,
		UNIT_COST_SCALE,
	);
	const nextStock = roundTo(previousStock.plus(addedBaseQty), 4);
	const nextAverageCost = previousStock.lte(0)
		? incomingUnitCost
		: roundTo(
				previousStock
					.times(previousAverageCost)
					.plus(totalPurchasePrice)
					.dividedBy(nextStock),
				UNIT_COST_SCALE,
			);

	return {
		addedBaseQty: roundTo(addedBaseQty, 4),
		previousStock: roundTo(previousStock, 4),
		nextStock,
		previousAverageCost: roundTo(previousAverageCost, UNIT_COST_SCALE),
		nextAverageCost,
		incomingUnitCost,
	};
}
