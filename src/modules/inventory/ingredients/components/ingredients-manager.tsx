"use client";

import { useMemo, useState, useTransition } from "react";
import {
	BASE_UNIT_OPTIONS,
	createDefaultPurchaseUnit,
	formatIdr,
	formatIdrUnit,
	formatQuantity,
	getBaseUnitLabel,
	parseLocaleNumber,
	toConversionString,
	type BaseUnit,
} from "../../shared";
import { deleteIngredientAction, saveIngredientAction } from "../actions";
import type { InventoryCategoryDTO } from "../../categories/types";
import type { IngredientFormValues, InventoryIngredientDTO } from "../types";

type Props = {
	initialIngredients: InventoryIngredientDTO[];
	categories: InventoryCategoryDTO[];
};

let unitRowSequence = 0;

function createUnitRowKey() {
	unitRowSequence += 1;
	return `unit-row-${unitRowSequence}`;
}

type PurchaseUnitFormRow = IngredientFormValues["purchaseUnits"][number] & {
	clientKey: string;
	isBaseRow: boolean;
};

type FormState = Omit<IngredientFormValues, "purchaseUnits"> & {
	id?: string;
	purchaseUnits: PurchaseUnitFormRow[];
};

function isBaseUnitPurchaseRow(
	unit: Pick<PurchaseUnitFormRow, "unitName" | "conversionFactor">,
	baseUnit: BaseUnit,
) {
	try {
		return (
			unit.unitName.trim().toLowerCase() ===
				getBaseUnitLabel(baseUnit).toLowerCase() &&
			toConversionString(parseLocaleNumber(unit.conversionFactor)) === "1.0000"
		);
	} catch {
		return false;
	}
}

function emptyForm(baseUnit: BaseUnit = "g"): FormState {
	const base = createDefaultPurchaseUnit(baseUnit);
	return {
		sku: "",
		name: "",
		categoryId: null,
		baseUnit,
		minStockAlert: "0",
		isActive: true,
		purchaseUnits: [
			{
				clientKey: createUnitRowKey(),
				isBaseRow: true,
				unitName: base.unitName,
				conversionFactor: base.conversionFactor,
				isDefault: true,
				lastPurchasePrice: "0",
			},
		],
	};
}

function formFromIngredient(ingredient: InventoryIngredientDTO): FormState {
	return {
		id: ingredient.id,
		sku: ingredient.sku,
		name: ingredient.name,
		categoryId: ingredient.categoryId,
		baseUnit: ingredient.baseUnit,
		minStockAlert: ingredient.minStockAlert,
		isActive: ingredient.isActive,
		purchaseUnits: ingredient.purchaseUnits.map((unit) => ({
			clientKey: createUnitRowKey(),
			isBaseRow: isBaseUnitPurchaseRow(unit, ingredient.baseUnit),
			id: unit.id,
			unitName: unit.unitName,
			conversionFactor: unit.conversionFactor,
			isDefault: unit.isDefault,
			lastPurchasePrice: unit.lastPurchasePrice,
		})),
	};
}

function normalizeUnitsForBaseUnit(
	units: FormState["purchaseUnits"],
	baseUnit: BaseUnit,
): FormState["purchaseUnits"] {
	const baseLabel = getBaseUnitLabel(baseUnit);
	const next = units.map((unit) => ({ ...unit }));
	const baseIndex = next.findIndex((unit) => unit.isBaseRow);
	if (baseIndex >= 0) {
		next[baseIndex] = {
			...next[baseIndex],
			isBaseRow: true,
			unitName: baseLabel,
			conversionFactor: "1",
		};
	} else {
		next.unshift({
			clientKey: createUnitRowKey(),
			isBaseRow: true,
			unitName: baseLabel,
			conversionFactor: "1",
			isDefault: next.every((u) => !u.isDefault),
			lastPurchasePrice: "0",
		});
	}
	return next;
}

export function IngredientsManager({ initialIngredients, categories }: Props) {
	const [items, setItems] = useState(initialIngredients);
	const [query, setQuery] = useState("");
	const [categoryFilter, setCategoryFilter] = useState("");
	const [statusFilter, setStatusFilter] = useState("all");
	const [form, setForm] = useState<FormState>(emptyForm());
	const [editingId, setEditingId] = useState<string | null>(null);
	const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
	const [isPending, startTransition] = useTransition();

	const filtered = useMemo(() => {
		const q = query.trim().toLowerCase();
		return items.filter((item) => {
			if (statusFilter === "active" && !item.isActive) return false;
			if (statusFilter === "inactive" && item.isActive) return false;
			if (categoryFilter && item.categoryId !== categoryFilter) return false;
			if (!q) return true;
			return [item.sku, item.name, item.baseUnit].some((value) =>
				value.toLowerCase().includes(q),
			);
		});
	}, [items, query, categoryFilter, statusFilter]);

	function showFeedback(type: "success" | "error", message: string) {
		setFeedback({ type, message });
	}

	function resetForm() {
		setEditingId(null);
		setForm(emptyForm());
	}

	function startEdit(item: InventoryIngredientDTO) {
		setEditingId(item.id);
		setForm(formFromIngredient(item));
		setFeedback(null);
	}

	function updateForm<K extends keyof FormState>(key: K, value: FormState[K]) {
		setForm((prev) => ({ ...prev, [key]: value }));
	}

	function onBaseUnitChange(baseUnit: BaseUnit) {
		setForm((prev) => ({
			...prev,
			baseUnit,
			purchaseUnits: normalizeUnitsForBaseUnit(prev.purchaseUnits, baseUnit),
		}));
	}

	function updateUnit(index: number, patch: Partial<FormState["purchaseUnits"][number]>) {
		setForm((prev) => {
			const purchaseUnits = prev.purchaseUnits.map((unit, i) =>
				i === index ? { ...unit, ...patch } : unit,
			);
			if (patch.isDefault) {
				for (let i = 0; i < purchaseUnits.length; i++) {
					if (i !== index) purchaseUnits[i] = { ...purchaseUnits[i], isDefault: false };
				}
			}
			return { ...prev, purchaseUnits };
		});
	}

	function addUnit() {
		setForm((prev) => ({
			...prev,
			purchaseUnits: [
				...prev.purchaseUnits,
				{
					clientKey: createUnitRowKey(),
					isBaseRow: false,
					unitName: "",
					conversionFactor: "",
					isDefault: false,
					lastPurchasePrice: "0",
				},
			],
		}));
	}

	function removeUnit(index: number) {
		setForm((prev) => {
			if (prev.purchaseUnits[index]?.isBaseRow) return prev;
			const next = prev.purchaseUnits.filter((_, i) => i !== index);
			if (next.length > 0 && !next.some((u) => u.isDefault)) next[0].isDefault = true;
			return { ...prev, purchaseUnits: next };
		});
	}

	function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		setFeedback(null);
		const payload: IngredientFormValues & { id?: string } = {
			...(form.id ? { id: form.id } : {}),
			sku: form.sku,
			name: form.name,
			categoryId: form.categoryId,
			baseUnit: form.baseUnit,
			minStockAlert: form.minStockAlert,
			isActive: form.isActive,
			purchaseUnits: form.purchaseUnits.map((unit) => ({
				id: unit.id,
				unitName: unit.unitName,
				conversionFactor: unit.conversionFactor,
				isDefault: unit.isDefault,
				lastPurchasePrice: unit.lastPurchasePrice,
			})),
		};
		startTransition(async () => {
			const res = await saveIngredientAction(payload);
			if (!res.success) {
				showFeedback("error", res.error);
				return;
			}
			setItems((prev) => {
				const idx = prev.findIndex((item) => item.id === res.data.id);
				if (idx === -1) return [res.data, ...prev].sort((a, b) => a.name.localeCompare(b.name));
				const copy = [...prev];
				copy[idx] = res.data;
				return copy.sort((a, b) => a.name.localeCompare(b.name));
			});
			showFeedback("success", editingId ? "Ingredient updated." : "Ingredient added.");
			resetForm();
		});
	}

	async function toggleActive(item: InventoryIngredientDTO) {
		startTransition(async () => {
			const res = await saveIngredientAction({
				id: item.id,
				sku: item.sku,
				name: item.name,
				categoryId: item.categoryId,
				baseUnit: item.baseUnit,
				minStockAlert: item.minStockAlert,
				isActive: !item.isActive,
				purchaseUnits: item.purchaseUnits.map((unit) => ({
					id: unit.id,
					unitName: unit.unitName,
					conversionFactor: unit.conversionFactor,
					isDefault: unit.isDefault,
					lastPurchasePrice: unit.lastPurchasePrice,
				})),
			});
			if (!res.success) {
				showFeedback("error", res.error);
				return;
			}
			setItems((prev) => prev.map((row) => (row.id === item.id ? res.data : row)));
			showFeedback("success", item.isActive ? "Ingredient deactivated." : "Ingredient activated.");
		});
	}

	function handleDelete(item: InventoryIngredientDTO) {
		if (!confirm(`Delete ingredient "${item.name}"?`)) return;
		startTransition(async () => {
			const res = await deleteIngredientAction(item.id);
			if (!res.success) {
				showFeedback("error", res.error);
				return;
			}
			setItems((prev) => prev.filter((row) => row.id !== item.id));
			if (editingId === item.id) resetForm();
			showFeedback("success", "Ingredient deleted.");
		});
	}

	const baseLabel = getBaseUnitLabel(form.baseUnit);
	const selectedEditing = items.find((item) => item.id === editingId);
	const baseUnitLocked = Boolean(selectedEditing?.hasMovements);

	return (
		<div className="space-y-6">
			{feedback ? (
				<div
					className={`rounded-xl border px-4 py-3 text-sm ${
						feedback.type === "success"
							? "border-emerald-200 bg-emerald-50 text-emerald-800"
							: "border-red-200 bg-red-50 text-red-800"
					}`}
				>
					{feedback.message}
				</div>
			) : null}

			<div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
				<section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
					<div className="mb-4 flex items-center justify-between gap-3">
						<div>
							<h2 className="text-base font-semibold text-[#111111]">
								{editingId ? "Edit Ingredient" : "Add Ingredient"}
							</h2>
							<p className="text-xs text-gray-500">
								The base unit is used for stock and recipes.
							</p>
						</div>
						{editingId ? (
							<button
								type="button"
								onClick={resetForm}
								className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
							>
								Cancel
							</button>
						) : null}
					</div>

					<form onSubmit={handleSubmit} className="space-y-4">
						<div className="grid gap-3 sm:grid-cols-2">
							<label className="space-y-1">
								<span className="text-xs font-medium text-gray-700">SKU</span>
								<input
									value={form.sku}
									onChange={(e) => updateForm("sku", e.target.value)}
									className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
									placeholder="MILK-UHT-1L"
									required
								/>
							</label>
							<label className="space-y-1">
								<span className="text-xs font-medium text-gray-700">Ingredient name</span>
								<input
									value={form.name}
									onChange={(e) => updateForm("name", e.target.value)}
									className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
									placeholder="Susu UHT Full Cream"
									required
								/>
							</label>
							<label className="space-y-1 sm:col-span-2">
								<span className="text-xs font-medium text-gray-700">Category</span>
								<select
									value={form.categoryId ?? ""}
									onChange={(e) => updateForm("categoryId", e.target.value || null)}
									className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#111111]"
								>
									<option value="">Uncategorized</option>
									{categories.filter((c) => c.isActive).map((category) => (
										<option key={category.id} value={category.id}>{category.name}</option>
									))}
								</select>
							</label>
						</div>

						<div className="grid gap-3 sm:grid-cols-2">
							<label className="space-y-1">
								<span className="text-xs font-medium text-gray-700">Base unit</span>
								<select
									value={form.baseUnit}
									onChange={(e) => onBaseUnitChange(e.target.value as BaseUnit)}
									disabled={baseUnitLocked}
									className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#111111] disabled:bg-gray-50"
								>
									{BASE_UNIT_OPTIONS.map((option) => (
										<option key={option.value} value={option.value}>
											{option.label}
										</option>
									))}
								</select>
								{baseUnitLocked ? (
									<p className="text-[11px] text-amber-700">
										Base unit is locked because this ingredient already has stock history.
									</p>
								) : null}
							</label>
							<label className="space-y-1">
								<span className="text-xs font-medium text-gray-700">Par level ({baseLabel})</span>
								<input
									value={form.minStockAlert}
									onChange={(e) => updateForm("minStockAlert", e.target.value)}
									className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
									inputMode="decimal"
									placeholder="0"
								/>
							</label>
						</div>

						<div className="space-y-3">
							<div className="flex items-center justify-between gap-3">
								<div>
									<h3 className="text-sm font-semibold text-[#111111]">Purchase unit conversions</h3>
									<p className="text-xs text-gray-500">An ingredient can have multiple purchase units.</p>
								</div>
								<button
									type="button"
									onClick={addUnit}
									className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
								>
									+ Add unit
								</button>
							</div>

							<div className="space-y-3">
								{form.purchaseUnits.map((unit, index) => {
									const isBaseRow = unit.isBaseRow;
									return (
										<div key={unit.clientKey} className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3">
											<div className="grid gap-2 sm:grid-cols-[1fr_120px_90px_auto] sm:items-end">
												<label className="space-y-1">
													<span className="text-[11px] font-medium text-gray-600">1 purchase unit</span>
													<input
														value={unit.unitName}
														onChange={(e) => updateUnit(index, { unitName: e.target.value })}
														className="w-full rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#111111]"
														placeholder="Karton (12L)"
														disabled={isBaseRow}
													/>
												</label>
												<label className="space-y-1">
													<span className="text-[11px] font-medium text-gray-600">= {baseLabel}</span>
													<input
														value={unit.conversionFactor}
														onChange={(e) => updateUnit(index, { conversionFactor: e.target.value })}
														className="w-full rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#111111]"
														inputMode="decimal"
														placeholder="12000"
														disabled={isBaseRow}
													/>
												</label>
												<label className="flex items-center gap-2 pb-2 text-xs text-gray-700">
													<input
														type="radio"
														name="defaultUnit"
														checked={unit.isDefault}
														onChange={() => updateUnit(index, { isDefault: true })}
													/>
													Default
												</label>
												<button
													type="button"
													onClick={() => removeUnit(index)}
													disabled={isBaseRow || form.purchaseUnits.length <= 1}
													className="rounded-md border border-[#E5E7EB] px-3 py-2 text-xs text-gray-600 hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
												>
													Delete
												</button>
											</div>
											<p className="mt-2 text-[11px] text-gray-500">
												1 {unit.unitName || "unit"} = {unit.conversionFactor || "…"} {baseLabel}
												{isBaseRow ? " • base unit 1:1 (automatic)" : ""}
											</p>
										</div>
									);
								})}
							</div>
						</div>

						<button
							type="submit"
							disabled={isPending}
							className="w-full rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-medium text-white hover:bg-black disabled:opacity-50"
						>
							{isPending ? "Saving..." : editingId ? "Save changes" : "Add ingredient"}
						</button>
					</form>
				</section>

				<section className="rounded-xl border border-[#E5E7EB] bg-white">
					<div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
						<div>
							<h2 className="text-base font-semibold text-[#111111]">Ingredients</h2>
							<p className="text-xs text-gray-500">{items.length} ingredients</p>
						</div>
						<div className="flex flex-wrap gap-2">
							<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
								<option value="all">All status</option>
								<option value="active">Active</option>
								<option value="inactive">Inactive</option>
							</select>
							<select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
								<option value="">All categories</option>
								{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
							</select>
							<input
								value={query}
								onChange={(e) => setQuery(e.target.value)}
								placeholder="Search SKU / name..."
								className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111] sm:w-56"
							/>
						</div>
					</div>

					<div className="overflow-x-auto">
						<table className="min-w-full text-sm">
							<thead className="bg-[#FAFAFA] text-left text-xs text-gray-500">
								<tr>
									<th className="px-4 py-3 font-medium">Ingredient</th>
									<th className="px-4 py-3 font-medium">Category</th>
									<th className="px-4 py-3 font-medium">Stock</th>
									<th className="px-4 py-3 font-medium">Avg Cost</th>
									<th className="px-4 py-3 font-medium">Nilai Stock</th>
									<th className="px-4 py-3 font-medium">Purchase Units</th>
									<th className="px-4 py-3 font-medium">Actions</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[#F0F0F0]">
								{filtered.map((item) => {
									const low = parseLocaleNumber(item.currentStock).lte(parseLocaleNumber(item.minStockAlert));
									return (
										<tr key={item.id} className="align-top">
											<td className="px-4 py-3">
												<div className="font-medium text-[#111111]">{item.name}</div>
												<div className="font-mono text-[11px] text-gray-500">{item.sku}</div>
												{!item.isActive ? (
													<span className="mt-1 inline-block rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-600">Inactive</span>
												) : null}
											</td>
											<td className="px-4 py-3 text-gray-700">{item.categoryName ?? <span className="text-gray-400">Uncategorized</span>}</td>
											<td className="px-4 py-3">
												<div className={low ? "font-medium text-amber-700" : "text-gray-800"}>
													{formatQuantity(item.currentStock)} {item.baseUnit}
												</div>
												<div className="text-[11px] text-gray-500">Par: {formatQuantity(item.minStockAlert)} {item.baseUnit}</div>
												{item.defaultPurchaseUnit && item.defaultPurchaseUnit.conversionFactor !== "1.0000" ? (
													<div className="text-[11px] text-gray-400">
														≈ {formatQuantity(parseLocaleNumber(item.currentStock).div(parseLocaleNumber(item.defaultPurchaseUnit.conversionFactor)))} {item.defaultPurchaseUnit.unitName}
													</div>
												) : null}
											</td>
											<td className="px-4 py-3 text-gray-700">{formatIdrUnit(item.averageCostPerBaseUnit)} / {item.baseUnit}</td>
											<td className="px-4 py-3 text-gray-700">{formatIdr(item.stockValue)}</td>
											<td className="px-4 py-3">
												<div className="space-y-1">
													{item.purchaseUnits.map((unit) => (
														<div key={unit.id} className="text-[11px] text-gray-600">
															<span className={unit.isDefault ? "font-medium text-[#111111]" : ""}>{unit.unitName}</span>
															<span className="text-gray-400"> = {formatQuantity(unit.conversionFactor)} {item.baseUnit}</span>
														</div>
													))}
												</div>
											</td>
											<td className="px-4 py-3">
												<div className="flex gap-2">
													<button
														type="button"
														onClick={() => startEdit(item)}
														className="rounded-md border border-[#E5E7EB] px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
													>
														Edit
													</button>
													<button
														type="button"
														onClick={() => toggleActive(item)}
														disabled={isPending}
														className="rounded-md border border-[#E5E7EB] px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
													>
														{item.isActive ? "Deactivate" : "Activate"}
													</button>
													<button
														type="button"
														onClick={() => handleDelete(item)}
														disabled={item.hasMovements}
														title={item.hasMovements ? "Ingredient with stock history cannot be deleted" : "Delete ingredient"}
														className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
													>
														Delete
													</button>
												</div>
											</td>
										</tr>
									);
								})}
								{filtered.length === 0 ? (
									<tr>
										<td colSpan={7} className="px-4 py-10 text-center text-sm text-gray-400">
											No ingredients yet.
										</td>
									</tr>
								) : null}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		</div>
	);
}
