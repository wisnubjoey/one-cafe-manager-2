"use client";

import { useMemo, useState, useTransition } from "react";
import { computeLineCost, computeUnitCost, formatDateTime, formatIdr, formatIdrUnit, formatQuantity, parseLocaleNumber } from "../../shared";
import type { InventoryIngredientDTO } from "../../ingredients/types";
import { createPrepBatchAction } from "../actions";
import type { PrepBatchDTO } from "../types";

type Props = {
	ingredients: InventoryIngredientDTO[];
	initialBatches: PrepBatchDTO[];
};

type InputLine = { ingredientId: string; qtyBase: string };

export function PrepManager({ ingredients, initialBatches }: Props) {
	const active = useMemo(() => ingredients.filter((i) => i.isActive), [ingredients]);
	const [outputIngredientId, setOutputIngredientId] = useState(active[0]?.id ?? "");
	const [outputQty, setOutputQty] = useState("1");
	const [notes, setNotes] = useState("");
	const [inputs, setInputs] = useState<InputLine[]>([{ ingredientId: active[1]?.id ?? active[0]?.id ?? "", qtyBase: "0" }]);
	const [batches, setBatches] = useState(initialBatches);
	const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
	const [isPending, startTransition] = useTransition();

	const outputIngredient = ingredients.find((i) => i.id === outputIngredientId);

	const preview = useMemo(() => {
		try {
			let total = parseLocaleNumber("0");
			for (const line of inputs) {
				const ing = ingredients.find((i) => i.id === line.ingredientId);
				if (!ing) continue;
				total = total.plus(computeLineCost(parseLocaleNumber(line.qtyBase || "0"), parseLocaleNumber(ing.averageCostPerBaseUnit)));
			}
			const outQty = parseLocaleNumber(outputQty || "0");
			const unitCost = outQty.gt(0) ? computeUnitCost(total, outQty, 6) : parseLocaleNumber("0");
			return { total: total.toString(), unitCost: unitCost.toString() };
		} catch {
			return { total: "0", unitCost: "0" };
		}
	}, [ingredients, inputs, outputQty]);

	function updateInput(index: number, patch: Partial<InputLine>) {
		setInputs((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
	}
	function addInput() {
		setInputs((prev) => [...prev, { ingredientId: active[0]?.id ?? "", qtyBase: "0" }]);
	}
	function removeInput(index: number) {
		setInputs((prev) => prev.filter((_, i) => i !== index));
	}

	function submit(e: React.FormEvent) {
		e.preventDefault();
		setFeedback(null);
		startTransition(async () => {
			const res = await createPrepBatchAction({
				outputIngredientId,
				outputQty,
				notes,
				inputs: inputs.map((line) => ({ ingredientId: line.ingredientId, qtyBase: line.qtyBase })),
			});
			if (!res.success) {
				setFeedback({ type: "error", message: res.error });
				return;
			}
			setFeedback({ type: "success", message: `Batch ${res.data.batchCode} berhasil disimpan.` });
			// optimistic local prepend
			if (outputIngredient) {
				setBatches((prev) => [
					{
						id: res.data.id,
						batchCode: res.data.batchCode,
						outputIngredientName: outputIngredient.name,
						outputIngredientSku: outputIngredient.sku,
						baseUnit: outputIngredient.baseUnit,
						outputQty,
						inputTotalCost: preview.total,
						outputUnitCost: preview.unitCost,
						notes: notes || null,
						createdAt: new Date().toISOString(),
						inputs: inputs.map((line) => {
							const ing = ingredients.find((i) => i.id === line.ingredientId);
							const unitCost = ing?.averageCostPerBaseUnit ?? "0";
							const total = ing
								? computeLineCost(parseLocaleNumber(line.qtyBase || "0"), parseLocaleNumber(unitCost)).toString()
								: "0";
							return {
								ingredientId: line.ingredientId,
								ingredientName: ing?.name ?? "-",
								baseUnit: ing?.baseUnit ?? "",
								quantityBase: line.qtyBase,
								unitCostSnapshot: unitCost,
								totalCost: total,
							};
						}),
					},
					...prev,
				].slice(0, 20));
			}
			setOutputQty("1");
			setNotes("");
			setInputs([{ ingredientId: active[0]?.id ?? "", qtyBase: "0" }]);
		});
	}

	return (
		<div className="space-y-6">
			{feedback ? <div className={`rounded-xl border px-4 py-3 text-sm ${feedback.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>{feedback.message}</div> : null}

			<div className="grid gap-6 xl:grid-cols-[560px_minmax(0,1fr)]">
				<section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
					<h2 className="text-base font-semibold text-[#111111]">Prep Batch</h2>
					<p className="mt-1 text-xs text-gray-500">Konsumsi bahan input, hasilkan bahan output. Biaya output dihitung dari total biaya input.</p>
					<form onSubmit={submit} className="mt-4 space-y-4">
						<div className="grid gap-3 sm:grid-cols-2">
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Output ingredient</span>
								<select value={outputIngredientId} onChange={(e) => setOutputIngredientId(e.target.value)} className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
									{active.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.baseUnit})</option>)}
								</select>
							</label>
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Qty hasil ({outputIngredient?.baseUnit ?? "base"})</span>
								<input value={outputQty} onChange={(e) => setOutputQty(e.target.value)} inputMode="decimal" className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm" />
							</label>
						</div>

						<div className="space-y-3">
							<div className="flex items-center justify-between gap-3">
								<div>
									<h3 className="text-sm font-semibold text-[#111111]">Input ingredients</h3>
									<p className="text-xs text-gray-500">Qty dalam satuan dasar bahan.</p>
								</div>
								<button type="button" onClick={addInput} className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">+ Add input</button>
							</div>
							{inputs.map((line, index) => {
								const ing = ingredients.find((i) => i.id === line.ingredientId);
								return (
									<div key={index} className="grid gap-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
										<label className="block space-y-1">
											<span className="text-[11px] font-medium text-gray-600">Bahan</span>
											<select value={line.ingredientId} onChange={(e) => updateInput(index, { ingredientId: e.target.value })} className="w-full rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
												{active.map((item) => <option key={item.id} value={item.id}>{item.name} ({formatQuantity(item.currentStock)} {item.baseUnit})</option>)}
											</select>
										</label>
										<label className="block space-y-1">
											<span className="text-[11px] font-medium text-gray-600">Qty ({ing?.baseUnit ?? "base"})</span>
											<input value={line.qtyBase} onChange={(e) => updateInput(index, { qtyBase: e.target.value })} inputMode="decimal" className="w-full rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm" />
										</label>
										<button type="button" onClick={() => removeInput(index)} disabled={inputs.length <= 1} className="rounded-md border border-[#E5E7EB] px-3 py-2 text-xs text-gray-600 hover:bg-white disabled:opacity-40">Remove</button>
									</div>
								);
							})}
						</div>

						<label className="block space-y-1">
							<span className="text-xs font-medium text-gray-700">Catatan</span>
							<input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm" />
						</label>

						<div className="rounded-lg border border-[#DDE7D8] bg-[#F6FAF3] p-4 text-sm text-[#23401D]">
							<div className="text-xs font-semibold uppercase tracking-wide text-[#4C6A43]">Preview biaya batch</div>
							<p className="mt-2">Total input cost: <strong>{formatIdr(preview.total)}</strong></p>
							<p>Cost per {outputIngredient?.baseUnit ?? "unit"} output: <strong>{formatIdrUnit(preview.unitCost)} / {outputIngredient?.baseUnit ?? "-"}</strong></p>
						</div>

						<button type="submit" disabled={isPending} className="w-full rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-medium text-white hover:bg-black disabled:opacity-50">{isPending ? "Saving..." : "Simpan batch produksi"}</button>
					</form>
				</section>

				<section className="rounded-xl border border-[#E5E7EB] bg-white">
					<div className="border-b border-[#E5E7EB] px-5 py-4">
						<h2 className="text-base font-semibold text-[#111111]">Riwayat prep</h2>
					</div>
					<div className="divide-y divide-[#F0F0F0]">
						{batches.map((batch) => (
							<div key={batch.id} className="px-5 py-4">
								<div className="flex flex-wrap items-start justify-between gap-3">
									<div>
										<div className="font-medium text-[#111111]">{batch.outputIngredientName} <span className="text-gray-400">•</span> <span className="text-emerald-700">+{formatQuantity(batch.outputQty)} {batch.baseUnit}</span></div>
										<div className="mt-0.5 font-mono text-[11px] text-gray-500">{batch.batchCode} • {formatDateTime(batch.createdAt)}</div>
									</div>
									<div className="text-right text-xs text-gray-600">
										<div>Total input: {formatIdr(batch.inputTotalCost)}</div>
										<div>Output cost: {formatIdrUnit(batch.outputUnitCost)} / {batch.baseUnit}</div>
									</div>
								</div>
								<div className="mt-2 flex flex-wrap gap-2">
									{batch.inputs.map((line) => (
										<span key={`${batch.id}-${line.ingredientId}`} className="rounded-full bg-gray-100 px-2 py-1 text-[11px] text-gray-700">
											-{formatQuantity(line.quantityBase)} {line.baseUnit} {line.ingredientName}
										</span>
									))}
								</div>
							</div>
						))}
						{batches.length === 0 ? <div className="px-5 py-10 text-center text-sm text-gray-400">No prep batches yet.</div> : null}
					</div>
				</section>
			</div>
		</div>
	);
}
