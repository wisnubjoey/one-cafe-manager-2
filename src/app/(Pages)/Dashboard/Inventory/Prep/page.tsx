import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listIngredients } from "@/modules/inventory/ingredients/service";
import { listPrepBatches } from "@/modules/inventory/prep-batches/service";
import { PrepManager } from "@/modules/inventory/prep-batches/components/prep-manager";

export const metadata: Metadata = {
	title: "Prep Batch",
	description: "Convert input ingredients into a prepared output item",
};

async function PrepContent() {
	await connection();
	const [ingredients, batches] = await Promise.all([
		listIngredients(),
		listPrepBatches(20),
	]);
	return <PrepManager ingredients={ingredients} initialBatches={batches} />;
}

export default function PrepPage() {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div>
				<p className="text-xs font-medium uppercase tracking-wider text-gray-500">Inventory</p>
				<h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111111]">Prep Batch</h1>
				<p className="mt-1 text-sm text-gray-500">Record prep production: input ingredients decrease and the output ingredient increases with calculated cost.</p>
			</div>
			<Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-gray-100" />}>
				<PrepContent />
			</Suspense>
		</div>
	);
}
