import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listVendors } from "@/modules/inventory/vendors/service";
import { VendorsManager } from "@/modules/inventory/vendors/components/vendors-manager";

export const metadata: Metadata = {
	title: "Vendors",
	description: "Manage vendors used when recording restock",
};

async function VendorsContent() {
	await connection();
	const vendors = await listVendors();
	return <VendorsManager initialVendors={vendors} />;
}

export default function VendorsPage() {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div>
				<p className="text-xs font-medium uppercase tracking-wider text-gray-500">Inventory</p>
				<h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111111]">Vendors</h1>
				<p className="mt-1 text-sm text-gray-500">Manage the vendors you select when recording restock.</p>
			</div>
			<Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-gray-100" />}>
				<VendorsContent />
			</Suspense>
		</div>
	);
}
