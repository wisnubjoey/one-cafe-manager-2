import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listIngredients } from "@/modules/inventory/ingredients/service";
import { listVendors } from "@/modules/inventory/vendors/service";
import { listRecentStockIns } from "@/modules/inventory/stock-in/service";
import { StockInManager } from "@/modules/inventory/stock-in/components/stock-in-manager";

export const metadata: Metadata = {
	title: "Restock",
	description: "Record incoming stock and update moving average cost",
};

async function StockInContent({
	searchParams,
}: {
	searchParams: Promise<{ vendorId?: string; startDate?: string; endDate?: string }>;
}) {
	await connection();
	const params = await searchParams;
	const vendorId = typeof params.vendorId === "string" && params.vendorId ? params.vendorId : undefined;
	const startDate = typeof params.startDate === "string" && params.startDate ? params.startDate : undefined;
	const endDate = typeof params.endDate === "string" && params.endDate ? params.endDate : undefined;
	const [ingredients, vendors, receipts] = await Promise.all([
		listIngredients(),
		listVendors(),
		listRecentStockIns(20, { vendorId, startDate, endDate }),
	]);
	return (
		<StockInManager
			ingredients={ingredients}
			vendors={vendors}
			initialReceipts={receipts}
			selectedVendorId={vendorId}
			startDate={startDate}
			endDate={endDate}
		/>
	);
}

export default function StockInPage({
	searchParams,
}: {
	searchParams: Promise<{ vendorId?: string; startDate?: string; endDate?: string }>;
}) {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div>
				<p className="text-xs font-medium uppercase tracking-wider text-gray-500">Inventory</p>
				<h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111111]">Restock</h1>
				<p className="mt-1 text-sm text-gray-500">
					Record purchases, choose a vendor and payment status, and update moving average cost automatically.
				</p>
			</div>
			<Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-gray-100" />}>
				<StockInContent searchParams={searchParams} />
			</Suspense>
		</div>
	);
}
