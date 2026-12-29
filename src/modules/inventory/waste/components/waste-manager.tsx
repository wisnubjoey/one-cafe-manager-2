"use client";

import { useMemo, useState, useTransition } from "react";
import { computeLineCost, formatDateTime, formatIdr, formatQuantity, parseLocaleNumber } from "../../shared";
import type { InventoryIngredientDTO } from "../../ingredients/types";
import { recordWasteAction } from "../actions";
import type { WasteRowDTO } from "../types";

type Props = {
	ingredients: InventoryIngredientDTO[];
	initialRows: WasteRowDTO[];
};

export function WasteManager({ ingredients, initialRows }: Props) {
	const active = useMemo(() => ingredients.filter((i) => i.isActive), [ingredients]);
	const [ingredientId, setIngredientId] = useState(active[0]?.id ?? "");
	const [qtyBase, setQtyBase] = useState("0");
	const [reference, setReference] = useState("");
	const [notes, setNotes] = useState("");
	const [rows, setRows] = useState(initialRows);
	const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
	const [isPending, startTransition] = useTransition();

	const selected = ingredients.find((i) => i.id === ingredientId);
	const previewCost = useMemo(() => {
		if (!selected) return "0";
		try {
			return computeLineCost(parseLocaleNumber(qtyBase || "0"), parseLocaleNumber(selected.averageCostPerBaseUnit)).toString();
		} catch {
			return "0";
		}
	}, [qtyBase, selected]);

	function submit(e: React.FormEvent) {
		e.preventDefault();
		setFeedback(null);
		startTransition(async () => {
			const res = await recordWasteAction({ ingredientId, qtyBase, reference, notes });
			if (!res.success) {
				setFeedback({ type: "error", message: res.error });
				return;
			}
			setFeedback({ type: "success", message: "Waste/loss saved." });
			if (selected) {
				const nextStock = parseLocaleNumber(selected.currentStock).minus(parseLocaleNumber(qtyBase || "0"));
				setRows((prev) => [
					{
						id: res.data.id,
						createdAt: new Date().toISOString(),
						ingredientName: selected.name,
						ingredientSku: selected.sku,
						baseUnit: selected.baseUnit,
						qtyBase,
						totalCost: previewCost,
						stockAfter: nextStock.toString(),
						reference: reference || null,
						notes: notes || null,
					},
					...prev,
				].slice(0, 20));
			}
			setQtyBase("0");
			setNotes("");
		});
	}

	return (
		<div className="space-y-6">
			{feedback ? (
				<div className={`rounded-xl border px-4 py-3 text-sm ${feedback.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>{feedback.message}</div>
			) : null}
			<div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
				<section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
					<h2 className="text-base font-semibold text-[#111111]">Record Waste & Loss</h2>
					<p className="mt-1 text-xs text-gray-500">Reduce stock for damage, spills, expiry, or other loss. Value uses current average cost.</p>
					<form onSubmit={submit} className="mt-4 space-y-4">
						<label className="block space-y-1">
							<span className="text-xs font-medium text-gray-700">Ingredient</span>
							<select value={ingredientId} onChange={(e) => setIngredientId(e.target.value)} className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
								{active.map((item) => <option key={item.id} value={item.id}>{item.name} ({formatQuantity(item.currentStock)} {item.baseUnit})</option>)}
							</select>
						</label>
						<label className="block space-y-1">
							<span className="text-xs font-medium text-gray-700">Waste quantity ({selected?.baseUnit ?? "base unit"})</span>
							<input value={qtyBase} onChange={(e) => setQtyBase(e.target.value)} inputMode="decimal" className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm" />
						</label>
						<div className="grid gap-3 sm:grid-cols-2">
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Reason</span>
								<select value={reference} onChange={(e) => setReference(e.target.value)} className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
									<option value="">Select reason</option>
									<option value="Expired">Expired</option>
									<option value="Spilled / Mistake">Spilled / Mistake</option>
									<option value="Spoiled">Spoiled</option>
									<option value="Tester">Tester</option>
									<option value="Staff Meal">Staff Meal</option>
								</select>
							</label>
							<label className="block space-y-1"><span className="text-xs font-medium text-gray-700">Notes (optional)</span><input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm" /></label>
						</div>
						<div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
							<div className="text-xs font-semibold uppercase tracking-wide text-amber-700">Preview dampak</div>
							<p className="mt-2">Stok berkurang <strong>-{formatQuantity(qtyBase || "0")} {selected?.baseUnit ?? ""}</strong></p>
							<p>Estimasi nilai waste: <strong>{formatIdr(previewCost)}</strong></p>
						</div>
						<button type="submit" disabled={isPending || !selected} className="w-full rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-medium text-white hover:bg-black disabled:opacity-50">{isPending ? "Saving..." : "Save waste & loss"}</button>
					</form>
				</section>

				<section className="rounded-xl border border-[#E5E7EB] bg-white">
					<div className="border-b border-[#E5E7EB] px-5 py-4">
						<h2 className="text-base font-semibold text-[#111111]">Riwayat waste</h2>
					</div>
					<div className="overflow-x-auto">
						<table className="min-w-full text-sm">
							<thead className="bg-[#FAFAFA] text-left text-xs text-gray-500"><tr><th className="px-4 py-3 font-medium">Time</th><th className="px-4 py-3 font-medium">Ingredient</th><th className="px-4 py-3 font-medium">Qty</th><th className="px-4 py-3 font-medium">Value</th><th className="px-4 py-3 font-medium">Stok akhir</th><th className="px-4 py-3 font-medium">Catatan</th></tr></thead>
							<tbody className="divide-y divide-[#F0F0F0]">
								{rows.map((row) => (
									<tr key={row.id}>
										<td className="px-4 py-3 text-xs text-gray-500">{formatDateTime(row.createdAt)}</td>
										<td className="px-4 py-3"><div className="font-medium text-[#111111]">{row.ingredientName}</div><div className="text-[11px] text-gray-500">{row.ingredientSku}</div></td>
										<td className="px-4 py-3 font-medium text-red-700">-{formatQuantity(row.qtyBase)} {row.baseUnit}</td>
										<td className="px-4 py-3 text-gray-700">{formatIdr(row.totalCost)}</td>
										<td className="px-4 py-3 text-gray-700">{formatQuantity(row.stockAfter)} {row.baseUnit}</td>
										<td className="px-4 py-3 text-xs text-gray-500">{row.notes || row.reference || "-"}</td>
									</tr>
								))}
								{rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">No waste/loss records yet.</td></tr> : null}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		</div>
	);
}
