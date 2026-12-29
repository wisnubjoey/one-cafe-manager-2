import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listIngredients } from "@/modules/inventory/ingredients/service";
import { listRecentWaste } from "@/modules/inventory/waste/service";
import { WasteManager } from "@/modules/inventory/waste/components/waste-manager";

export const metadata: Metadata = {
	title: "Waste & Loss",
	description: "Record damaged, expired, or lost stock",
};

async function WasteContent() {
	await connection();
	const [ingredients, rows] = await Promise.all([listIngredients(), listRecentWaste(20)]);
	return <WasteManager ingredients={ingredients} initialRows={rows} />;
}

export default function WastePage() {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div>
				<p className="text-xs font-medium uppercase tracking-wider text-gray-500">Inventory</p>
				<h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111111]">Waste & Loss</h1>
				<p className="mt-1 text-sm text-gray-500">Record damaged, spilled, or expired stock so inventory stays accurate.</p>
			</div>
			<Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-gray-100" />}>
				<WasteContent />
			</Suspense>
		</div>
	);
}
