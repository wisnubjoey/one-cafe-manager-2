"use client";

import { useMemo, useState, useTransition } from "react";
import { formatDateTime, formatIdr, formatQuantity, parseLocaleNumber } from "../../shared";
import { createStockOpnameAction } from "../actions";
import type { OpnameLineDraft, OpnameSessionDTO } from "../types";

type Props = {
	initialLines: OpnameLineDraft[];
	initialSessions: OpnameSessionDTO[];
};

export function StockOpnameManager({ initialLines, initialSessions }: Props) {
	const [lines, setLines] = useState(initialLines);
	const [sessions, setSessions] = useState(initialSessions);
	const [notes, setNotes] = useState("");
	const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
	const [isPending, startTransition] = useTransition();

	const summary = useMemo(() => {
		let changed = 0;
		let absValue = "0";
		let total = parseLocaleNumber("0");
		for (const line of lines) {
			try {
				const delta = parseLocaleNumber(line.countedQty || "0").minus(parseLocaleNumber(line.systemQty));
				if (!delta.isZero()) {
					changed += 1;
					total = total.plus(delta.abs().times(parseLocaleNumber(line.unitCostSnapshot)));
				}
			} catch {
				// ignore invalid draft row while typing
			}
		}
		absValue = total.toString();
		return { changed, absValue };
	}, [lines]);

	function updateCount(id: string, countedQty: string) {
		setLines((prev) => prev.map((line) => (line.ingredientId === id ? { ...line, countedQty } : line)));
	}

	function submit(e: React.FormEvent) {
		e.preventDefault();
		setFeedback(null);
		startTransition(async () => {
			const res = await createStockOpnameAction({
				notes,
				lines: lines.map((line) => ({ ingredientId: line.ingredientId, countedQty: line.countedQty })),
			});
			if (!res.success) {
				setFeedback({ type: "error", message: res.error });
				return;
			}
			setFeedback({ type: "success", message: `Stock opname ${res.data.code} berhasil disimpan.` });
			setSessions((prev) => [
				{
					id: res.data.id,
					code: res.data.code,
					notes: notes || null,
					createdAt: new Date().toISOString(),
					lineCount: lines.length,
					adjustedCount: summary.changed,
					totalAdjustmentValue: summary.absValue,
				},
				...prev,
			]);
			// sync system qty to counted qty locally
			setLines((prev) => prev.map((line) => ({ ...line, systemQty: line.countedQty })));
			setNotes("");
		});
	}

	return (
		<div className="space-y-6">
			{feedback ? <div className={`rounded-xl border px-4 py-3 text-sm ${feedback.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>{feedback.message}</div> : null}

			<section className="rounded-xl border border-[#E5E7EB] bg-white">
				<div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
					<div>
						<h2 className="text-base font-semibold text-[#111111]">Stock Count</h2>
						<p className="text-xs text-gray-500">Bandingkan stok sistem dengan hasil hitung fisik, lalu simpan selisih sebagai adjustment.</p>
					</div>
					<div className="text-xs text-gray-600">
						<div><span className="font-medium text-[#111111]">{summary.changed}</span> bahan berubah</div>
						<div>Nilai selisih: <span className="font-medium text-[#111111]">{formatIdr(summary.absValue)}</span></div>
					</div>
				</div>
				<form onSubmit={submit}>
					<div className="overflow-x-auto">
						<table className="min-w-full text-sm">
							<thead className="bg-[#FAFAFA] text-left text-xs text-gray-500">
								<tr>
									<th className="px-4 py-3 font-medium">Bahan</th>
									<th className="px-4 py-3 font-medium">Stok Sistem</th>
									<th className="px-4 py-3 font-medium">Stok Fisik</th>
									<th className="px-4 py-3 font-medium">Difference</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[#F0F0F0]">
								{lines.map((line) => {
									let deltaText = "0";
									let deltaClass = "text-gray-500";
									try {
										const delta = parseLocaleNumber(line.countedQty || "0").minus(parseLocaleNumber(line.systemQty));
										deltaText = delta.toString();
										if (delta.gt(0)) deltaClass = "text-emerald-700 font-medium";
										if (delta.lt(0)) deltaClass = "text-red-700 font-medium";
									} catch {
										deltaText = "…";
									}
									return (
										<tr key={line.ingredientId}>
											<td className="px-4 py-3">
												<div className="font-medium text-[#111111]">{line.ingredientName}</div>
												<div className="font-mono text-[11px] text-gray-500">{line.ingredientSku}</div>
											</td>
											<td className="px-4 py-3 text-gray-700">{formatQuantity(line.systemQty)} {line.baseUnit}</td>
											<td className="px-4 py-3">
												<div className="flex items-center gap-2">
													<input
														value={line.countedQty}
														onChange={(e) => updateCount(line.ingredientId, e.target.value)}
														inputMode="decimal"
														className="w-36 rounded-md border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
													/>
													<span className="text-xs text-gray-500">{line.baseUnit}</span>
												</div>
											</td>
											<td className={`px-4 py-3 ${deltaClass}`}>{deltaText} {line.baseUnit}</td>
										</tr>
									);
								})}
								{lines.length === 0 ? <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-gray-400">No active ingredients found.</td></tr> : null}
							</tbody>
						</table>
					</div>
					<div className="flex flex-col gap-3 border-t border-[#E5E7EB] p-4 sm:flex-row sm:items-end">
						<label className="block flex-1 space-y-1">
							<span className="text-xs font-medium text-gray-700">Notes opname</span>
							<input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm" placeholder="Contoh: opname akhir hari" />
						</label>
						<button type="submit" disabled={isPending || lines.length === 0} className="rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-medium text-white hover:bg-black disabled:opacity-50">
							{isPending ? "Saving..." : "Save stock count"}
						</button>
					</div>
				</form>
			</section>

			<section className="rounded-xl border border-[#E5E7EB] bg-white">
				<div className="border-b border-[#E5E7EB] px-5 py-4">
					<h2 className="text-base font-semibold text-[#111111]">Stock count history</h2>
				</div>
				<div className="overflow-x-auto">
					<table className="min-w-full text-sm">
						<thead className="bg-[#FAFAFA] text-left text-xs text-gray-500"><tr><th className="px-4 py-3 font-medium">Time</th><th className="px-4 py-3 font-medium">Code</th><th className="px-4 py-3 font-medium">Lines</th><th className="px-4 py-3 font-medium">Berubah</th><th className="px-4 py-3 font-medium">Nilai selisih</th><th className="px-4 py-3 font-medium">Notes</th></tr></thead>
						<tbody className="divide-y divide-[#F0F0F0]">
							{sessions.map((s) => (
								<tr key={s.id}>
									<td className="px-4 py-3 text-xs text-gray-500">{formatDateTime(s.createdAt)}</td>
									<td className="px-4 py-3 font-mono text-xs text-[#111111]">{s.code}</td>
									<td className="px-4 py-3 text-gray-700">{s.lineCount}</td>
									<td className="px-4 py-3 text-gray-700">{s.adjustedCount}</td>
									<td className="px-4 py-3 text-gray-700">{formatIdr(s.totalAdjustmentValue)}</td>
									<td className="px-4 py-3 text-xs text-gray-500">{s.notes || "-"}</td>
								</tr>
							))}
							{sessions.length === 0 ? <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">No stock count sessions yet.</td></tr> : null}
						</tbody>
					</table>
				</div>
			</section>
		</div>
	);
}
