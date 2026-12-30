import Link from "next/link";
import { formatDateTime, formatIdr, formatIdrUnit, formatQuantity } from "../../shared";
import type { LedgerRowDTO } from "../types";

type Props = {
	rows: LedgerRowDTO[];
	ingredients: Array<{ id: string; name: string }>;
	totalRows: number;
	page: number;
	pageSize: number;
	selectedIngredientId?: string;
	selectedMovementType?: string;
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

function movementLabel(type: string) {
	return MOVEMENT_OPTIONS.find((option) => option.value === type)?.label ?? type;
}

function movementTone(type: string) {
	if (type === "STOCK_IN" || type === "PREP_IN") return "text-emerald-700";
	if (type === "WASTE" || type === "PREP_OUT" || type === "SALE_DEDUCTION") return "text-red-700";
	return "text-amber-700";
}

function hrefFor(basePath: string, params: Record<string, string | undefined>) {
	const search = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value) search.set(key, value);
	}
	const qs = search.toString();
	return qs ? `${basePath}?${qs}` : basePath;
}

export function LedgerTable({
	rows,
	ingredients,
	totalRows,
	page,
	pageSize,
	selectedIngredientId,
	selectedMovementType,
	basePath,
}: Props) {
	const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));

	return (
		<div className="space-y-4">
			<section className="rounded-xl border border-[#E5E7EB] bg-white p-4">
				<form className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]">
					<label className="space-y-1">
						<span className="text-xs font-medium text-gray-700">Ingredient</span>
						<select
							name="ingredientId"
							defaultValue={selectedIngredientId ?? ""}
							className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm"
						>
							<option value="">All ingredients</option>
							{ingredients.map((ingredient) => (
								<option key={ingredient.id} value={ingredient.id}>
									{ingredient.name}
								</option>
							))}
						</select>
					</label>
					<label className="space-y-1">
						<span className="text-xs font-medium text-gray-700">Type</span>
						<select
							name="type"
							defaultValue={selectedMovementType ?? ""}
							className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm"
						>
							{MOVEMENT_OPTIONS.map((option) => (
								<option key={option.value || "all"} value={option.value}>
									{option.label}
								</option>
							))}
						</select>
					</label>
					<div className="flex items-end">
						<button className="w-full rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white hover:bg-black md:w-auto">
							Filter
						</button>
					</div>
				</form>
			</section>

			<section className="rounded-xl border border-[#E5E7EB] bg-white">
				<div className="border-b border-[#E5E7EB] px-5 py-4">
					<h2 className="text-base font-semibold text-[#111111]">Stock History</h2>
					<p className="text-xs text-gray-500">{totalRows} movements recorded</p>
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
								<th className="px-4 py-3 font-medium">Cost</th>
								<th className="px-4 py-3 font-medium">Stock After</th>
								<th className="px-4 py-3 font-medium">Avg Cost</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-[#F0F0F0]">
							{rows.map((row) => {
								const delta = Number(row.baseQtyDelta);
								return (
									<tr key={row.id} className="align-top">
										<td className="px-4 py-3 text-xs text-gray-500">
											<div>{formatDateTime(row.createdAt)}</div>
											{row.reference ? <div className="text-[11px] text-gray-400">{row.reference}</div> : null}
										</td>
										<td className="px-4 py-3">
											<div className="font-medium text-[#111111]">{row.ingredientName}</div>
											<div className="font-mono text-[11px] text-gray-500">{row.ingredientSku}</div>
										</td>
										<td className="px-4 py-3">
											<span className={`text-xs font-medium ${movementTone(row.movementType)}`}>
												{movementLabel(row.movementType)}
											</span>
										</td>
										<td className="px-4 py-3 text-gray-700">
											{formatQuantity(row.inputQty)} {row.inputUnitName}
											<div className="text-[11px] text-gray-400">x {formatQuantity(row.conversionFactorSnapshot)}</div>
										</td>
										<td className={`px-4 py-3 font-medium ${delta >= 0 ? "text-emerald-700" : "text-red-700"}`}>
											{delta >= 0 ? "+" : ""}{formatQuantity(row.baseQtyDelta)} {row.baseUnit}
										</td>
										<td className="px-4 py-3 text-gray-700">
											<div>{formatIdr(row.totalCost)}</div>
											<div className="text-[11px] text-gray-400">{formatIdrUnit(row.unitCostSnapshot)} / {row.baseUnit}</div>
										</td>
										<td className="px-4 py-3 text-gray-700">
											{formatQuantity(row.stockAfter)} {row.baseUnit}
											<div className="text-[11px] text-gray-400">from {formatQuantity(row.stockBefore)}</div>
										</td>
										<td className="px-4 py-3 text-gray-700">{formatIdrUnit(row.averageCostAfter)} / {row.baseUnit}</td>
									</tr>
								);
							})}
							{rows.length === 0 ? (
								<tr>
									<td colSpan={8} className="px-4 py-10 text-center text-sm text-gray-400">
										No stock movements yet.
									</td>
								</tr>
							) : null}
						</tbody>
					</table>
				</div>
				<div className="flex items-center justify-between gap-3 border-t border-[#E5E7EB] px-5 py-3 text-sm">
					<p className="text-gray-500">Page {page} from {totalPages}</p>
					<div className="flex gap-2">
						{page > 1 ? (
							<Link
								className="rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
								href={hrefFor(basePath, {
									ingredientId: selectedIngredientId,
									type: selectedMovementType,
									page: String(page - 1),
								})}
							>
								Previous
							</Link>
						) : (
							<span className="rounded-md border border-[#F0F0F0] px-3 py-1.5 text-xs text-gray-300">Previous</span>
						)}
						{page < totalPages ? (
							<Link
								className="rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
								href={hrefFor(basePath, {
									ingredientId: selectedIngredientId,
									type: selectedMovementType,
									page: String(page + 1),
								})}
							>
								Next
							</Link>
						) : (
							<span className="rounded-md border border-[#F0F0F0] px-3 py-1.5 text-xs text-gray-300">Next</span>
						)}
					</div>
				</div>
			</section>
		</div>
	);
}
