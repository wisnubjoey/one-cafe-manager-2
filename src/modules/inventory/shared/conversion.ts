import {
	CONVERSION_SCALE,
	roundTo,
	STOCK_SCALE,
	toDecimal,
	type DecimalInput,
} from "./decimal";

/**
 * Convert a purchase quantity into the ingredient base unit.
 *
 * Example: `2 Slop` with a factor of `50` becomes `100 pcs`.
 */
export function convertToBase(
	quantity: DecimalInput,
	conversionFactor: DecimalInput,
): ReturnType<typeof toDecimal> {
	const qty = toDecimal(quantity);
	const factor = roundTo(conversionFactor, CONVERSION_SCALE);

	if (qty.isNegative()) {
		throw new Error("Jumlah tidak boleh negatif");
	}

	if (!factor.gt(0)) {
		throw new Error("Faktor konversi harus lebih besar dari 0");
	}

	return roundTo(qty.times(factor), STOCK_SCALE);
}
