import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listOpnameDraftLines, listOpnameSessions } from "@/modules/inventory/stock-opname/service";
import { StockOpnameManager } from "@/modules/inventory/stock-opname/components/stock-opname-manager";

export const metadata: Metadata = {
	title: "Stock Count",
	description: "Compare system stock with physical count and save adjustments",
};

async function StockOpnameContent() {
	await connection();
	const [lines, sessions] = await Promise.all([
		listOpnameDraftLines(),
		listOpnameSessions(20),
	]);
	return <StockOpnameManager initialLines={lines} initialSessions={sessions} />;
}

export default function StockOpnamePage() {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div>
				<p className="text-xs font-medium uppercase tracking-wider text-gray-500">Inventory</p>
				<h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111111]">Stock Count</h1>
				<p className="mt-1 text-sm text-gray-500">Compare system stock with a physical count, then save adjustments to stock history.</p>
			</div>
			<Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-gray-100" />}>
				<StockOpnameContent />
			</Suspense>
		</div>
	);
}
