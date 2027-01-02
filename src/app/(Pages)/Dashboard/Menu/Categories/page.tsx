import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { CategoriesManager } from "@/modules/menu/categories/components/categories-manager";
import { listMenuCategoriesWithCounts } from "@/modules/menu/categories/service";

export const metadata: Metadata = {
	title: "Menu Categories",
	description: "Kelola kategori untuk mengelompokkan daftar menu cafe",
};

function CategoriesSkeleton() {
	return (
		<div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
			<div className="h-80 animate-pulse rounded-xl bg-gray-100" />
			<div className="h-80 animate-pulse rounded-xl bg-gray-100" />
		</div>
	);
}

async function MenuCategoriesContent() {
	await connection();
	const categories = await listMenuCategoriesWithCounts();

	return <CategoriesManager categories={categories} />;
}

export default function MenuCategoriesPage() {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div>
				<p className="text-xs font-medium uppercase tracking-wider text-gray-500">
					Menu
				</p>
				<h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111111]">
					Categories
				</h1>
				<p className="mt-1 text-sm text-gray-500">
					Kelola kategori untuk mengelompokkan daftar menu cafe.
				</p>
			</div>

			<Suspense fallback={<CategoriesSkeleton />}>
				<MenuCategoriesContent />
			</Suspense>
		</div>
	);
}
