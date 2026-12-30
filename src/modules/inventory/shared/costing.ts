import {
	MONEY_SCALE,
	roundTo,
	toDecimal,
	UNIT_COST_SCALE,
	type DecimalInput,
} from "./decimal";

/**
 * Cost for one base unit, e.g. `Rp 5.000 / 1.000 g = Rp 5 / g`.
 */
export function computeUnitCost(
	totalCost: DecimalInput,
	quantity: DecimalInput,
	scale = UNIT_COST_SCALE,
): ReturnType<typeof toDecimal> {
	const total = toDecimal(totalCost);
	const qty = toDecimal(quantity);

	if (total.isNegative()) {
		throw new Error("Total biaya tidak boleh negatif");
	}

	if (!qty.gt(0)) {
		throw new Error("Kuantitas harus lebih besar dari 0");
	}

	return roundTo(total.dividedBy(qty), scale);
}

/**
 * Monetary value of a quantity at a given unit cost.
 */
export function computeLineCost(
	quantity: DecimalInput,
	unitCost: DecimalInput,
): ReturnType<typeof toDecimal> {
	const qty = toDecimal(quantity);
	const cost = toDecimal(unitCost);

	if (qty.isNegative() || cost.isNegative()) {
		throw new Error("Kuantitas dan biaya tidak boleh negatif");
	}

	return roundTo(qty.times(cost), MONEY_SCALE);
}
