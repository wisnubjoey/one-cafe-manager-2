"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
	formatDateTime,
	formatIdr,
	formatIdrUnit,
	formatQuantity,
	getStockStatus,
	movementLabel,
	movementTone,
	STOCK_STATUS_LABELS,
	STOCK_STATUS_TONES,
	type StockStatus,
} from "../../shared";
import type { LedgerRowDTO } from "../../ledger/types";

export type CurrentStockItem = {
	id: string;
	sku: string;
	name: string;
	baseUnit: string;
	currentStock: string;
	minStockAlert: string;
	averageCostPerBaseUnit: string;
	stockValue: string;
	isActive: boolean;
};

type Props = {
	items: CurrentStockItem[];
	ledgerRows: LedgerRowDTO[];
	ledgerTotalRows: number;
	ledgerPage: number;
	ledgerPageSize: number;
	totalStockValue: string;
	tab: "stock" | "history";
	statusFilter: "all" | "needs-reorder";
	selectedIngredientId?: string;
	selectedMovementType?: string;
	startDate?: string;
	endDate?: string;
	basePath: string;
};

const MOVEMENT_OPTIONS = [
	{ value: "", label: "All types" },
	{ value: "STOCK_IN", label: "Restock" },
	{ value: "PREP_OUT", label: "Prep Batch (Out)" },
	{ value: "PREP_IN", label: "Prep Batch (In)" },
	{ value: "WASTE", label: "Waste & Loss" },
	{ value: "OPNAME_ADJUSTMENT", label: "Stock Count" },
	{ value: "SALE_DEDUCTION", label: "POS Sale" },
] as const;

function hrefFor(basePath: string, params: Record<string, string | undefined>) {
	const search = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value) search.set(key, value);
	}
	const qs = search.toString();
	return qs ? `${basePath}?${qs}` : basePath;
}

function StatusBadge({ status }: { status: StockStatus }) {
	return (
		<span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${STOCK_STATUS_TONES[status]}`}>
			{STOCK_STATUS_LABELS[status]}
		</span>
	);
}

export function CurrentStockView({
	items,
	ledgerRows,
	ledgerTotalRows,
	ledgerPage,
	ledgerPageSize,
	totalStockValue,
	tab,
	statusFilter,
	selectedIngredientId,
	selectedMovementType,
	startDate,
	endDate,
	basePath,
}: Props) {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const [drawerId, setDrawerId] = useState<string | null>(null);
	const [search, setSearch] = useState("");

	const visibleItems = useMemo(() => {
		const q = search.trim().toLowerCase();
		return items.filter((item) => {
			const status = getStockStatus(item.currentStock, item.minStockAlert);
			if (statusFilter === "needs-reorder" && status === "in_stock") return false;
			if (!q) return true;
			return [item.name, item.sku, item.baseUnit].some((v) => v.toLowerCase().includes(q));
		});
	}, [items, search, statusFilter]);

	const counts = useMemo(() => {
		let out = 0;
		let low = 0;
		let inStock = 0;
		for (const item of items) {
			const status = getStockStatus(item.currentStock, item.minStockAlert);
			if (status === "out_of_stock") out += 1;
			else if (status === "low_stock") low += 1;
			else inStock += 1;
		}
		return { out, low, inStock, needsReorder: out + low };
	}, [items]);

	const selectedItem = items.find((item) => item.id === drawerId) ?? null;
	const selectedHistory = useMemo(
		() => (drawerId ? ledgerRows.filter((row) => row.ingredientId === drawerId).slice(0, 20) : []),
		[drawerId, ledgerRows],
	);

	const totalPages = Math.max(1, Math.ceil(ledgerTotalRows / ledgerPageSize));

	function openTab(next: "stock" | "history") {
		const params = new URLSearchParams(searchParams.toString());
		params.set("tab", next);
		if (next === "stock") params.delete("page");
		router.push(`${pathname}?${params.toString()}`);
	}

	return (
		<div className="space-y-6">
			<section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
				<div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
					<p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Stock Value</p>
					<p className="mt-4 font-mono text-3xl font-bold tracking-tight text-[#111111]">{formatIdr(totalStockValue)}</p>
					<p className="mt-2 text-xs text-gray-500">Current stock × average cost</p>
				</div>
				<div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
					<p className="text-xs font-semibold uppercase tracking-wider text-gray-500">In Stock</p>
					<p className="mt-4 font-mono text-3xl font-bold tracking-tight text-emerald-700">{counts.inStock}</p>
					<p className="mt-2 text-xs text-gray-500">Ingredients above par level</p>
				</div>
				<div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
					<p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Low Stock</p>
					<p className={`mt-4 font-mono text-3xl font-bold tracking-tight ${counts.low > 0 ? "text-amber-700" : "text-[#111111]"}`}>{counts.low}</p>
					<p className="mt-2 text-xs text-gray-500">At or below par level</p>
				</div>
				<div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
					<p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Out of Stock</p>
					<p className={`mt-4 font-mono text-3xl font-bold tracking-tight ${counts.out > 0 ? "text-red-700" : "text-[#111111]"}`}>{counts.out}</p>
					<p className="mt-2 text-xs text-gray-500">Needs immediate restock</p>
				</div>
			</section>

			<div className="flex flex-wrap items-center gap-2 border-b border-[#E5E7EB]">
				<button type="button" onClick={() => openTab("stock")} className={`border-b-2 px-3 py-2 text-sm font-medium ${tab === "stock" ? "border-[#111111] text-[#111111]" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
					Current Stock
				</button>
				<button type="button" onClick={() => openTab("history")} className={`border-b-2 px-3 py-2 text-sm font-medium ${tab === "history" ? "border-[#111111] text-[#111111]" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
					Stock History
				</button>
			</div>

			{tab === "stock" ? (
				<section className="rounded-xl border border-[#E5E7EB] bg-white">
					<div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 md:flex-row md:items-center md:justify-between">
						<div>
							<h2 className="text-base font-semibold text-[#111111]">Current Stock</h2>
							<p className="text-xs text-gray-500">Real-time stock by ingredient. Click an item to see its history.</p>
						</div>
						<div className="flex flex-wrap gap-2">
							<Link href={hrefFor(basePath, { tab: "stock", status: statusFilter === "needs-reorder" ? undefined : "needs-reorder" })} className={`rounded-lg border px-3 py-2 text-xs font-medium ${statusFilter === "needs-reorder" ? "border-amber-300 bg-amber-50 text-amber-800" : "border-[#E5E7EB] text-gray-700 hover:bg-gray-50"}`}>
								{statusFilter === "needs-reorder" ? "Showing Needs Reorder" : "Needs Reorder"}
							</Link>
							<Link href="/Dashboard/Inventory/Stock-Opname" className="rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50">Stock Count</Link>
							<Link href="/Dashboard/Inventory/Stock-In" className="rounded-lg bg-[#111111] px-3 py-2 text-xs font-medium text-white hover:bg-black">Restock</Link>
						</div>
					</div>
					<div className="border-b border-[#F0F0F0] px-5 py-3">
						<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ingredient..." className="w-full max-w-sm rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm" />
					</div>
					<div className="overflow-x-auto">
						<table className="min-w-full text-sm">
							<thead className="bg-[#FAFAFA] text-left text-xs text-gray-500">
								<tr>
									<th className="px-4 py-3 font-medium">Ingredient</th>
									<th className="px-4 py-3 font-medium">Current Stock</th>
									<th className="px-4 py-3 font-medium">Par Level</th>
									<th className="px-4 py-3 font-medium">Avg Cost</th>
									<th className="px-4 py-3 font-medium">Stock Value</th>
									<th className="px-4 py-3 font-medium">Status</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[#F0F0F0]">
								{visibleItems.map((item) => {
									const status = getStockStatus(item.currentStock, item.minStockAlert);
									return (
										<tr key={item.id} className="cursor-pointer hover:bg-[#FAFAFA]" onClick={() => setDrawerId(item.id)}>
											<td className="px-4 py-3">
												<div className="font-medium text-[#111111]">{item.name}</div>
												<div className="font-mono text-[11px] text-gray-500">{item.sku}</div>
											</td>
											<td className="px-4 py-3 text-gray-700">{formatQuantity(item.currentStock)} {item.baseUnit}</td>
											<td className="px-4 py-3 text-gray-600">{formatQuantity(item.minStockAlert)} {item.baseUnit}</td>
											<td className="px-4 py-3 text-gray-600">{formatIdrUnit(item.averageCostPerBaseUnit)} / {item.baseUnit}</td>
											<td className="px-4 py-3 text-gray-700">{formatIdr(item.stockValue)}</td>
											<td className="px-4 py-3"><StatusBadge status={status} /></td>
										</tr>
									);
								})}
								{visibleItems.length === 0 ? (
									<tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">No ingredients found.</td></tr>
								) : null}
							</tbody>
						</table>
					</div>
				</section>
			) : (
				<section className="space-y-4">
					<div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
						<form className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_160px_160px_auto]">
							<input type="hidden" name="tab" value="history" />
							<label className="space-y-1">
								<span className="text-xs font-medium text-gray-700">Ingredient</span>
								<select name="ingredientId" defaultValue={selectedIngredientId ?? ""} className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
									<option value="">All ingredients</option>
									{items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
								</select>
							</label>
							<label className="space-y-1">
								<span className="text-xs font-medium text-gray-700">Type</span>
								<select name="type" defaultValue={selectedMovementType ?? ""} className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
									{MOVEMENT_OPTIONS.map((option) => <option key={option.value || "all"} value={option.value}>{option.label}</option>)}
								</select>
							</label>
							<label className="space-y-1">
								<span className="text-xs font-medium text-gray-700">From</span>
								<input type="date" name="startDate" defaultValue={startDate ?? ""} className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm" />
							</label>
							<label className="space-y-1">
								<span className="text-xs font-medium text-gray-700">To</span>
								<input type="date" name="endDate" defaultValue={endDate ?? ""} className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm" />
							</label>
							<div className="flex items-end">
								<button className="w-full rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white hover:bg-black md:w-auto">Filter</button>
							</div>
						</form>
						<p className="mt-3 text-xs text-gray-500">POS sales automatically deduct stock through recipes. (POS recipe integration is not connected yet.)</p>
					</div>

					<div className="rounded-xl border border-[#E5E7EB] bg-white">
						<div className="border-b border-[#E5E7EB] px-5 py-4">
							<h2 className="text-base font-semibold text-[#111111]">Stock History</h2>
							<p className="text-xs text-gray-500">{ledgerTotalRows} movements recorded</p>
						</div>
						<div className="overflow-x-auto">
							<table className="min-w-full text-sm">
								<thead className="bg-[#FAFAFA] text-left text-xs text-gray-500">
									<tr>
										<th className="px-4 py-3 font-medium">Time</th>
										<th className="px-4 py-3 font-medium">Ingredient</th>
										<th className="px-4 py-3 font-medium">Type</th>
										<th className="px-4 py-3 font-medium">Input</th>
										<th className="px-4 py-3 font-medium">Delta</th>
										<th className="px-4 py-3 font-medium">Stock After</th>
										<th className="px-4 py-3 font-medium">Avg Cost</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-[#F0F0F0]">
									{ledgerRows.map((row) => {
										const delta = Number(row.baseQtyDelta);
										return (
											<tr key={row.id}>
												<td className="px-4 py-3 text-xs text-gray-500">
													<div>{formatDateTime(row.createdAt)}</div>
													{row.reference ? <div className="text-[11px] text-gray-400">{row.reference}</div> : null}
												</td>
												<td className="px-4 py-3">
													<div className="font-medium text-[#111111]">{row.ingredientName}</div>
													<div className="font-mono text-[11px] text-gray-500">{row.ingredientSku}</div>
												</td>
												<td className="px-4 py-3"><span className={`text-xs font-medium ${movementTone(row.movementType)}`}>{movementLabel(row.movementType)}</span></td>
												<td className="px-4 py-3 text-gray-700">{formatQuantity(row.inputQty)} {row.inputUnitName}</td>
												<td className={`px-4 py-3 font-medium ${delta >= 0 ? "text-emerald-700" : "text-red-700"}`}>{delta >= 0 ? "+" : ""}{formatQuantity(row.baseQtyDelta)} {row.baseUnit}</td>
												<td className="px-4 py-3 text-gray-700">{formatQuantity(row.stockAfter)} {row.baseUnit}</td>
												<td className="px-4 py-3 text-gray-700">{formatIdrUnit(row.averageCostAfter)} / {row.baseUnit}</td>
											</tr>
										);
									})}
									{ledgerRows.length === 0 ? <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-gray-400">No stock movements yet.</td></tr> : null}
								</tbody>
							</table>
						</div>
						<div className="flex items-center justify-between gap-3 border-t border-[#E5E7EB] px-5 py-3 text-sm">
							<p className="text-gray-500">Page {ledgerPage} of {totalPages}</p>
							<div className="flex gap-2">
								{ledgerPage > 1 ? <Link className="rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50" href={hrefFor(basePath, { tab: "history", ingredientId: selectedIngredientId, type: selectedMovementType, startDate, endDate, page: String(ledgerPage - 1) })}>Previous</Link> : <span className="rounded-md border border-[#F0F0F0] px-3 py-1.5 text-xs text-gray-300">Previous</span>}
								{ledgerPage < totalPages ? <Link className="rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50" href={hrefFor(basePath, { tab: "history", ingredientId: selectedIngredientId, type: selectedMovementType, startDate, endDate, page: String(ledgerPage + 1) })}>Next</Link> : <span className="rounded-md border border-[#F0F0F0] px-3 py-1.5 text-xs text-gray-300">Next</span>}
							</div>
						</div>
					</div>
				</section>
			)}

			{selectedItem ? (
				<div className="fixed inset-0 z-50 flex justify-end bg-black/20" onClick={() => setDrawerId(null)}>
					<div className="h-full w-full max-w-xl overflow-y-auto border-l border-[#E5E7EB] bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
						<div className="flex items-start justify-between gap-4">
							<div>
								<p className="text-xs font-medium uppercase tracking-wider text-gray-500">Ingredient Detail</p>
								<h3 className="mt-1 text-xl font-semibold text-[#111111]">{selectedItem.name}</h3>
								<p className="mt-1 font-mono text-xs text-gray-500">{selectedItem.sku}</p>
							</div>
							<button type="button" onClick={() => setDrawerId(null)} className="rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50">Close</button>
						</div>

						<div className="mt-5 grid grid-cols-2 gap-3">
							<div className="rounded-lg border border-[#E5E7EB] p-3">
								<p className="text-[11px] uppercase tracking-wide text-gray-500">Current Stock</p>
								<p className="mt-2 text-lg font-semibold text-[#111111]">{formatQuantity(selectedItem.currentStock)} {selectedItem.baseUnit}</p>
							</div>
							<div className="rounded-lg border border-[#E5E7EB] p-3">
								<p className="text-[11px] uppercase tracking-wide text-gray-500">Status</p>
								<div className="mt-2"><StatusBadge status={getStockStatus(selectedItem.currentStock, selectedItem.minStockAlert)} /></div>
							</div>
							<div className="rounded-lg border border-[#E5E7EB] p-3">
								<p className="text-[11px] uppercase tracking-wide text-gray-500">Par Level</p>
								<p className="mt-2 text-sm font-medium text-[#111111]">{formatQuantity(selectedItem.minStockAlert)} {selectedItem.baseUnit}</p>
							</div>
							<div className="rounded-lg border border-[#E5E7EB] p-3">
								<p className="text-[11px] uppercase tracking-wide text-gray-500">Avg Cost</p>
								<p className="mt-2 text-sm font-medium text-[#111111]">{formatIdrUnit(selectedItem.averageCostPerBaseUnit)} / {selectedItem.baseUnit}</p>
							</div>
						</div>

						<div className="mt-6 flex gap-2">
							<Link href={`/Dashboard/Inventory/Stock-In?ingredientId=${selectedItem.id}`} className="rounded-lg bg-[#111111] px-3 py-2 text-xs font-medium text-white hover:bg-black">Restock</Link>
							<Link href={hrefFor(basePath, { tab: "history", ingredientId: selectedItem.id })} className="rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50">Open full history</Link>
						</div>

						<div className="mt-6">
							<h4 className="text-sm font-semibold text-[#111111]">Recent Stock History</h4>
							<p className="mt-1 text-xs text-gray-500">Latest movements for this ingredient.</p>
							<div className="mt-3 space-y-2">
								{selectedHistory.map((row) => {
									const delta = Number(row.baseQtyDelta);
									return (
										<div key={row.id} className="rounded-lg border border-[#F0F0F0] px-3 py-2">
											<div className="flex items-center justify-between gap-3">
												<span className={`text-xs font-medium ${movementTone(row.movementType)}`}>{movementLabel(row.movementType)}</span>
												<span className={`text-xs font-medium ${delta >= 0 ? "text-emerald-700" : "text-red-700"}`}>{delta >= 0 ? "+" : ""}{formatQuantity(row.baseQtyDelta)} {row.baseUnit}</span>
											</div>
											<div className="mt-1 text-[11px] text-gray-500">{formatDateTime(row.createdAt)}{row.reference ? ` • ${row.reference}` : ""}</div>
										</div>
									);
								})}
								{selectedHistory.length === 0 ? <div className="rounded-lg border border-dashed border-[#E5E7EB] px-3 py-6 text-center text-sm text-gray-400">No movements for this ingredient yet.</div> : null}
							</div>
						</div>
					</div>
				</div>
			) : null}
		</div>
	);
}
