"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { formatDateTime, formatIdr, formatIdrUnit, formatQuantity } from "../../shared";
import type { InventoryIngredientDTO } from "../../ingredients/types";
import type { InventoryVendorDTO } from "../../vendors/types";
import { previewStockInAction, receiveStockAction } from "../actions";
import type { StockInPreview, StockInReceiptDTO } from "../types";

type Props = {
	ingredients: InventoryIngredientDTO[];
	vendors: InventoryVendorDTO[];
	initialReceipts: StockInReceiptDTO[];
	selectedVendorId?: string;
	startDate?: string;
	endDate?: string;
};

function todayRef() {
	return `IN-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}`;
}

export function StockInManager({
	ingredients,
	vendors,
	initialReceipts,
	selectedVendorId,
	startDate,
	endDate,
}: Props) {
	const activeIngredients = useMemo(
		() => ingredients.filter((item) => item.isActive),
		[ingredients],
	);
	const [ingredientId, setIngredientId] = useState(activeIngredients[0]?.id ?? "");
	const selected = ingredients.find((item) => item.id === ingredientId) ?? activeIngredients[0];
	const [purchaseUnitId, setPurchaseUnitId] = useState(
		selected?.defaultPurchaseUnit?.id ?? selected?.purchaseUnits[0]?.id ?? "",
	);
	const effectivePurchaseUnitId =
		selected?.purchaseUnits.some((unit) => unit.id === purchaseUnitId)
			? purchaseUnitId
			: (selected?.defaultPurchaseUnit?.id ?? selected?.purchaseUnits[0]?.id ?? "");
	const [qtyPurchased, setQtyPurchased] = useState("1");
	const [totalPurchasePrice, setTotalPurchasePrice] = useState("0");
	const [vendorId, setVendorId] = useState("");
	const [paymentStatus, setPaymentStatus] = useState<"PAID" | "UNPAID">("UNPAID");
	const [reference, setReference] = useState(todayRef());
	const [notes, setNotes] = useState("");
	const [preview, setPreview] = useState<StockInPreview | null>(null);
	const [receipts, setReceipts] = useState(initialReceipts);
	const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
	const [isPending, startTransition] = useTransition();
	const [isPreviewing, startPreview] = useTransition();

	const canPreview = Boolean(
		ingredientId && effectivePurchaseUnitId && qtyPurchased && totalPurchasePrice,
	);

	useEffect(() => {
		if (!canPreview) return;
		const handle = setTimeout(() => {
			startPreview(async () => {
				const res = await previewStockInAction({
					ingredientId,
					purchaseUnitId: effectivePurchaseUnitId,
					qtyPurchased,
					totalPurchasePrice,
				});
				setPreview(res.success ? res.data : null);
			});
		}, 250);
		return () => clearTimeout(handle);
	}, [canPreview, ingredientId, effectivePurchaseUnitId, qtyPurchased, totalPurchasePrice]);

	function submit(e: React.FormEvent) {
		e.preventDefault();
		setFeedback(null);
		startTransition(async () => {
			const res = await receiveStockAction({
				ingredientId,
				purchaseUnitId: effectivePurchaseUnitId,
				vendorId: vendorId || null,
				paymentStatus,
				qtyPurchased,
				totalPurchasePrice,
				reference,
				notes,
			});
			if (!res.success) {
				setFeedback({ type: "error", message: res.error });
				return;
			}
			setFeedback({ type: "success", message: "Restock saved." });
			// Refresh receipts via lightweight local prepend from preview
			if (preview && selected) {
				const newRow: StockInReceiptDTO = {
					id: res.data.id,
					ingredientName: selected.name,
					ingredientSku: selected.sku,
					baseUnit: selected.baseUnit,
					inputQty: preview.qtyPurchased,
					inputUnitName: preview.purchaseUnitName,
					baseQtyDelta: preview.addedBaseQty,
					totalCost: preview.totalPurchasePrice,
					unitCostSnapshot: preview.incomingUnitCostPerBaseUnit,
					vendorId: vendorId || null,
					vendorName: vendors.find((vendor) => vendor.id === vendorId)?.name ?? null,
					paymentStatus,
					stockAfter: preview.nextStock,
					averageCostAfter: preview.nextAverageCost,
					reference: reference || null,
					notes: notes || null,
					createdAt: new Date().toISOString(),
				};
				setReceipts((prev) => [newRow, ...prev].slice(0, 20));
			}
			setQtyPurchased("1");
			setTotalPurchasePrice("0");
			setNotes("");
		});
	}

	return (
		<div className="space-y-6">
			{feedback ? (
				<div className={`rounded-xl border px-4 py-3 text-sm ${feedback.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>
					{feedback.message}
				</div>
			) : null}

			<div className="grid gap-6 xl:grid-cols-[460px_minmax(0,1fr)]">
				<section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
					<h2 className="text-base font-semibold text-[#111111]">Restock</h2>
					<p className="mt-1 text-xs text-gray-500">Record purchases and update moving average cost automatically.</p>

					<form onSubmit={submit} className="mt-4 space-y-4">
						<label className="block space-y-1">
							<span className="text-xs font-medium text-gray-700">Ingredient</span>
							<select value={ingredientId} onChange={(e) => setIngredientId(e.target.value)} className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
								{activeIngredients.map((item) => (
									<option key={item.id} value={item.id}>{item.name} ({item.sku})</option>
								))}
							</select>
						</label>

						<div className="grid gap-3 sm:grid-cols-2">
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Vendor</span>
								<select value={vendorId} onChange={(e) => setVendorId(e.target.value)} className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
									<option value="">No vendor</option>
									{vendors.filter((vendor) => vendor.isActive).map((vendor) => (
										<option key={vendor.id} value={vendor.id}>{vendor.name}</option>
									))}
								</select>
							</label>
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Payment status</span>
								<select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as "PAID" | "UNPAID")} className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
									<option value="UNPAID">Unpaid</option>
									<option value="PAID">Paid</option>
								</select>
							</label>
						</div>

						<label className="block space-y-1">
							<span className="text-xs font-medium text-gray-700">Purchase unit</span>
							<select value={effectivePurchaseUnitId} onChange={(e) => setPurchaseUnitId(e.target.value)} className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
								{selected?.purchaseUnits.map((unit) => (
									<option key={unit.id} value={unit.id}>
										{unit.unitName} (1 = {formatQuantity(unit.conversionFactor)} {selected.baseUnit})
									</option>
								))}
							</select>
						</label>

						<div className="grid gap-3 sm:grid-cols-2">
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Quantity</span>
								<input value={qtyPurchased} onChange={(e) => setQtyPurchased(e.target.value)} inputMode="decimal" className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm" />
							</label>
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Total purchase cost (IDR)</span>
								<input value={totalPurchasePrice} onChange={(e) => setTotalPurchasePrice(e.target.value)} inputMode="decimal" className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm" />
							</label>
						</div>

						<div className="grid gap-3 sm:grid-cols-2">
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Reference (optional)</span>
								<input value={reference} onChange={(e) => setReference(e.target.value)} className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm" />
							</label>
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Notes (optional)</span>
								<input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm" />
							</label>
						</div>

						<div className="rounded-lg border border-[#DDE7D8] bg-[#F6FAF3] p-4 text-sm text-[#23401D]">
							<div className="text-xs font-semibold uppercase tracking-wide text-[#4C6A43]">Conversion & cost preview</div>
							{isPreviewing ? <p className="mt-2 text-gray-600">Calculating...</p> : null}
							{canPreview && preview ? (
								<div className="mt-2 space-y-1">
									<p>This will add <strong>+{formatQuantity(preview.addedBaseQty)} {preview.baseUnit}</strong>.</p>
									<p>Incoming cost: <strong>{formatIdrUnit(preview.incomingUnitCostPerBaseUnit)} / {preview.baseUnit}</strong> ({formatIdr(preview.incomingUnitCostPerPurchaseUnit)} / {preview.purchaseUnitName}).</p>
									<p className="text-xs text-[#4C6A43]">
										Stock: {formatQuantity(preview.currentStock)} → {formatQuantity(preview.nextStock)} {preview.baseUnit} • Avg cost: {formatIdrUnit(preview.currentAverageCost)} → {formatIdrUnit(preview.nextAverageCost)} / {preview.baseUnit}
									</p>
								</div>
							) : (
								<p className="mt-2 text-gray-600">Enter quantity and price to see the preview.</p>
							)}
						</div>

						<button type="submit" disabled={isPending || !selected} className="w-full rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-medium text-white hover:bg-black disabled:opacity-50">
							{isPending ? "Saving..." : "Save restock"}
						</button>
					</form>
				</section>

				<section className="rounded-xl border border-[#E5E7EB] bg-white">
					<div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 md:flex-row md:items-center md:justify-between">
						<div>
							<h2 className="text-base font-semibold text-[#111111]">Recent restocks</h2>
							<p className="text-xs text-gray-500">Filter vendor and date range.</p>
						</div>
						<form className="flex flex-wrap gap-2">
							<select name="vendorId" defaultValue={selectedVendorId ?? ""} className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
								<option value="">All vendors</option>
								{vendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}
							</select>
							<input type="date" name="startDate" defaultValue={startDate ?? ""} className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm" />
							<input type="date" name="endDate" defaultValue={endDate ?? ""} className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm" />
							<button className="rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white hover:bg-black">Filter</button>
						</form>
					</div>
					<div className="overflow-x-auto">
						<table className="min-w-full text-sm">
							<thead className="bg-[#FAFAFA] text-left text-xs text-gray-500">
								<tr>
									<th className="px-4 py-3 font-medium">Time</th>
									<th className="px-4 py-3 font-medium">Ingredient</th>
									<th className="px-4 py-3 font-medium">Vendor</th>
									<th className="px-4 py-3 font-medium">Payment</th>
									<th className="px-4 py-3 font-medium">Purchased qty</th>
									<th className="px-4 py-3 font-medium">Added (base)</th>
									<th className="px-4 py-3 font-medium">Total</th>
									<th className="px-4 py-3 font-medium">New avg cost</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[#F0F0F0]">
								{receipts.map((row) => (
									<tr key={row.id}>
										<td className="px-4 py-3 text-xs text-gray-500">{formatDateTime(row.createdAt)}</td>
										<td className="px-4 py-3">
											<div className="font-medium text-[#111111]">{row.ingredientName}</div>
											<div className="text-[11px] text-gray-500">{row.reference || row.notes || row.ingredientSku}</div>
										</td>
										<td className="px-4 py-3 text-gray-700">{row.vendorName ?? "-"}</td>
										<td className="px-4 py-3 text-gray-700">{row.paymentStatus === "PAID" ? "Paid" : "Unpaid"}</td>
										<td className="px-4 py-3 text-gray-700">{formatQuantity(row.inputQty)} {row.inputUnitName}</td>
										<td className="px-4 py-3 font-medium text-emerald-700">+{formatQuantity(row.baseQtyDelta)} {row.baseUnit}</td>
										<td className="px-4 py-3 text-gray-700">{formatIdr(row.totalCost)}</td>
										<td className="px-4 py-3 text-gray-700">{formatIdrUnit(row.averageCostAfter)} / {row.baseUnit}</td>
									</tr>
								))}
								{receipts.length === 0 ? (
									<tr><td colSpan={8} className="px-4 py-10 text-center text-sm text-gray-400">No restock records yet.</td></tr>
								) : null}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		</div>
	);
}
