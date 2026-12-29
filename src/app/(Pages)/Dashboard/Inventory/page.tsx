import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listIngredients } from "@/modules/inventory/ingredients/service";
import { getLedgerMeta, listLedgerRows } from "@/modules/inventory/ledger/service";
import { getInventoryOverview } from "@/modules/inventory/overview/service";
import { CurrentStockView } from "@/modules/inventory/current-stock/components/current-stock-view";
import type { LedgerMovementType } from "@/modules/inventory/ledger/types";

export const metadata: Metadata = {
	title: "Current Stock",
	description: "Track current stock and stock movement history",
};

const PAGE_SIZE = 25;

function parsePage(value: string | string[] | undefined) {
	const raw = Array.isArray(value) ? value[0] : value;
	const parsed = Number.parseInt(raw ?? "1", 10);
	if (!Number.isFinite(parsed) || parsed < 1) return 1;
	return parsed;
}

async function InventoryContent({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	await connection();
	const params = await searchParams;
	const tab = params.tab === "history" ? "history" : "stock";
	const status = params.status === "needs-reorder" ? "needs-reorder" : "all";
	const ingredientId = typeof params.ingredientId === "string" && params.ingredientId ? params.ingredientId : undefined;
	const type = typeof params.type === "string" && params.type ? (params.type as LedgerMovementType) : undefined;
	const startDate = typeof params.startDate === "string" && params.startDate ? params.startDate : undefined;
	const endDate = typeof params.endDate === "string" && params.endDate ? params.endDate : undefined;
	const requestedPage = parsePage(params.page);

	const [overview, ingredients, ledgerMeta] = await Promise.all([
		getInventoryOverview(),
		listIngredients(),
		getLedgerMeta({ ingredientId, movementType: type, startDate, endDate }),
	]);

	const totalPages = Math.max(1, Math.ceil(ledgerMeta.totalRows / PAGE_SIZE));
	const page = Math.min(requestedPage, totalPages);
	const ledgerRows = await listLedgerRows({
		ingredientId,
		movementType: type,
		startDate,
		endDate,
		limit: PAGE_SIZE,
		offset: (page - 1) * PAGE_SIZE,
	});

	return (
		<CurrentStockView
			items={ingredients.map((item) => ({
				id: item.id,
				sku: item.sku,
				name: item.name,
				baseUnit: item.baseUnit,
				currentStock: item.currentStock,
				minStockAlert: item.minStockAlert,
				averageCostPerBaseUnit: item.averageCostPerBaseUnit,
				stockValue: item.stockValue,
				isActive: item.isActive,
			}))}
			ledgerRows={ledgerRows}
			ledgerTotalRows={ledgerMeta.totalRows}
			ledgerPage={page}
			ledgerPageSize={PAGE_SIZE}
			totalStockValue={overview.totalStockValue}
			tab={tab}
			statusFilter={status}
			selectedIngredientId={ingredientId}
			selectedMovementType={type}
			startDate={startDate}
			endDate={endDate}
			basePath="/Dashboard/Inventory"
		/>
	);
}

export default function InventoryPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div>
				<p className="text-xs font-medium uppercase tracking-wider text-gray-500">Inventory</p>
				<h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111111]">Current Stock</h1>
				<p className="mt-1 text-sm text-gray-500">Check stock levels, see what needs reorder, and review stock history.</p>
			</div>
			<Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-gray-100" />}>
				<InventoryContent searchParams={searchParams} />
			</Suspense>
		</div>
	);
}
