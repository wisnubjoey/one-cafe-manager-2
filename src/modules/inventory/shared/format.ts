import { toDecimal, type DecimalInput } from "./decimal";

function formatGrouped(
	value: DecimalInput,
	minimumFractionDigits: number,
	maximumFractionDigits: number,
): string {
	const rounded = toDecimal(value).toDecimalPlaces(maximumFractionDigits);
	const fixed = rounded.abs().toFixed(maximumFractionDigits);
	const [intPart, fracPartRaw = ""] = fixed.split(".");
	let fracPart = fracPartRaw;
	while (fracPart.length > minimumFractionDigits && fracPart.endsWith("0")) {
		fracPart = fracPart.slice(0, -1);
	}
	const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
	const sign = rounded.isNeg() && !rounded.isZero() ? "-" : "";
	return fracPart.length > 0 ? `${sign}${grouped},${fracPart}` : `${sign}${grouped}`;
}

/** Format a monetary amount, defaulting to whole rupiah. */
export function formatIdr(value: DecimalInput, fractionDigits = 0): string {
	return `Rp ${formatGrouped(value, fractionDigits, fractionDigits)}`;
}

/** Format a per-base-unit cost with up to 6 decimals (e.g. Rp 20,50 / ml). */
export function formatIdrUnit(value: DecimalInput): string {
	return `Rp ${formatGrouped(value, 2, 6)}`;
}

/** Format a stock quantity with up to 4 decimals and no trailing zeroes. */
export function formatQuantity(value: DecimalInput): string {
	return formatGrouped(value, 0, 4);
}

/** Format a plain decimal with a configurable precision. */
export function formatNumber(
	value: DecimalInput,
	maximumFractionDigits = 6,
): string {
	return formatGrouped(value, 0, maximumFractionDigits);
}

const MAKASSAR_OFFSET_MS = 8 * 60 * 60 * 1000;

/** Format an ISO date/time deterministically in Asia/Makassar (UTC+8). */
export function formatDateTime(value: string | Date): string {
	const date = typeof value === "string" ? new Date(value) : value;
	if (Number.isNaN(date.getTime())) return "-";
	const shifted = new Date(date.getTime() + MAKASSAR_OFFSET_MS);
	const dd = String(shifted.getUTCDate()).padStart(2, "0");
	const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0");
	const yyyy = shifted.getUTCFullYear();
	const hh = String(shifted.getUTCHours()).padStart(2, "0");
	const mi = String(shifted.getUTCMinutes()).padStart(2, "0");
	const ss = String(shifted.getUTCSeconds()).padStart(2, "0");
	return `${dd}/${mm}/${yyyy}, ${hh}.${mi}.${ss}`;
}
