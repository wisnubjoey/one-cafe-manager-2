export const BASE_UNITS = ["g", "ml", "pcs"] as const;

export type BaseUnit = (typeof BASE_UNITS)[number];

export const BASE_UNIT_LABELS: Record<BaseUnit, string> = {
	g: "gram",
	ml: "mililiter",
	pcs: "pcs",
};

export const BASE_UNIT_OPTIONS: ReadonlyArray<{
	value: BaseUnit;
	label: string;
	category: string;
}> = [
	{ value: "g", label: "gram (g)", category: "Berat" },
	{ value: "ml", label: "mililiter (ml)", category: "Volume" },
	{ value: "pcs", label: "pcs", category: "Jumlah" },
];

/**
 * Common supplier units shown as quick-add suggestions. Values are factors
 * relative to the matching base unit.
 */
export const PURCHASE_UNIT_PRESETS: Record<
	BaseUnit,
	ReadonlyArray<{ name: string; factor: string }>
> = {
	g: [
		{ name: "Kilogram (kg)", factor: "1000" },
		{ name: "Ons", factor: "100" },
	],
	ml: [
		{ name: "Liter (L)", factor: "1000" },
		{ name: "Botol 600 ml", factor: "600" },
	],
	pcs: [
		{ name: "Lusin", factor: "12" },
		{ name: "Kodi", factor: "20" },
		{ name: "Slop", factor: "50" },
	],
};

export function isBaseUnit(value: string): value is BaseUnit {
	return (BASE_UNITS as readonly string[]).includes(value);
}

export function getBaseUnitLabel(baseUnit: BaseUnit): string {
	return BASE_UNIT_LABELS[baseUnit];
}

/**
 * Every ingredient starts with a 1:1 purchase unit so it can be bought
 * directly in its base unit.
 */
export function createDefaultPurchaseUnit(baseUnit: BaseUnit) {
	return {
		unitName: BASE_UNIT_LABELS[baseUnit],
		conversionFactor: "1",
		isDefault: true,
	};
}
