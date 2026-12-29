import Decimal from "decimal.js";

// Keep one global configuration for all inventory math. Precision is high
// enough for bulky stock quantities and very small per-unit costs.
Decimal.set({
	precision: 30,
	rounding: Decimal.ROUND_HALF_UP,
	toExpNeg: -30,
	toExpPos: 30,
});

/** Stock quantities are stored with 4 decimal places. */
export const STOCK_SCALE = 4;
/** Cost per base unit is stored with 6 decimal places. */
export const UNIT_COST_SCALE = 6;
/** Monetary totals are stored with 2 decimal places. */
export const MONEY_SCALE = 2;
/** Purchase unit conversion factors are stored with 4 decimal places. */
export const CONVERSION_SCALE = 4;

export type DecimalInput = Decimal.Value | null | undefined;

/**
 * Convert an arbitrary input into a Decimal. Empty values fall back to 0,
 * while non-finite numbers are rejected so they can never reach the database.
 */
export function toDecimal(value: DecimalInput, fallback: Decimal.Value = 0): Decimal {
	if (value === null || value === undefined) return new Decimal(fallback);
	if (value instanceof Decimal) return value;
	if (typeof value === "string" && value.trim() === "") {
		return new Decimal(fallback);
	}
	if (typeof value === "number" && !Number.isFinite(value)) {
		throw new Error("Nilai numerik tidak valid");
	}
	return new Decimal(value);
}

/**
 * Parse user input that may use Indonesian formatting (`1.234,56`) or plain
 * decimal formatting (`1234.56`).
 */
export function parseLocaleNumber(
	value: string | number | Decimal | null | undefined,
): Decimal {
	if (value === null || value === undefined) return new Decimal(0);
	if (value instanceof Decimal) return value;
	if (typeof value === "number") return toDecimal(value);

	const cleaned = value
		.trim()
		.replace(/^rp\.?/i, "")
		.replace(/[\s\u00a0]/g, "");

	if (!cleaned) return new Decimal(0);

	const hasComma = cleaned.includes(",");
	const hasDot = cleaned.includes(".");

	let normalized = cleaned;
	if (hasComma && hasDot) {
		// Indonesian convention: dots are thousands, comma is decimal.
		normalized = cleaned.replace(/\./g, "").replace(/,/g, ".");
	} else if (hasComma) {
		normalized = cleaned.replace(/,/g, ".");
	} else if (hasDot && /^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
		// Only dot separators in groups of three, e.g. "25.000" or "1.234.567".
		normalized = cleaned.replace(/\./g, "");
	}

	try {
		return toDecimal(normalized);
	} catch {
		throw new Error(`Angka tidak valid: ${value}`);
	}
}

export function roundTo(value: DecimalInput, scale: number): Decimal {
	return toDecimal(value).toDecimalPlaces(scale, Decimal.ROUND_HALF_UP);
}

export function toFixedString(value: DecimalInput, scale: number): string {
	return roundTo(value, scale).toFixed(scale);
}

export function toStockString(value: DecimalInput): string {
	return toFixedString(value, STOCK_SCALE);
}

export function toUnitCostString(value: DecimalInput): string {
	return toFixedString(value, UNIT_COST_SCALE);
}

export function toMoneyString(value: DecimalInput): string {
	return toFixedString(value, MONEY_SCALE);
}

export function toConversionString(value: DecimalInput): string {
	return toFixedString(value, CONVERSION_SCALE);
}
