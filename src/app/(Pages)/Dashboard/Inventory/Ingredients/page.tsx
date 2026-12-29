import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { listIngredients } from "@/modules/inventory/ingredients/service";
import { ensureDefaultCategories, listCategories } from "@/modules/inventory/categories/service";
import { IngredientsManager } from "@/modules/inventory/ingredients/components/ingredients-manager";
import { CategoriesManager } from "@/modules/inventory/categories/components/categories-manager";

export const metadata: Metadata = {
	title: "Ingredients",
	description: "Manage ingredients, categories, and purchase unit conversions",
};

async function IngredientsContent() {
	await connection();
	await ensureDefaultCategories();
	const [ingredients, categories] = await Promise.all([
		listIngredients(),
		listCategories(),
	]);
	return <IngredientsManager initialIngredients={ingredients} categories={categories} />;
}

async function CategoriesContent() {
	await connection();
	await ensureDefaultCategories();
	const categories = await listCategories();
	return <CategoriesManager initialCategories={categories} />;
}

async function IngredientsTabs({
	searchParams,
}: {
	searchParams: Promise<{ tab?: string }>;
}) {
	const params = await searchParams;
	const tab = params.tab === "categories" ? "categories" : "ingredients";
	return (
		<>
			<div className="flex gap-2 border-b border-[#E5E7EB]">
				<Link href="/Dashboard/Inventory/Ingredients" className={`border-b-2 px-3 py-2 text-sm font-medium ${tab === "ingredients" ? "border-[#111111] text-[#111111]" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
					Ingredients
				</Link>
				<Link href="/Dashboard/Inventory/Ingredients?tab=categories" className={`border-b-2 px-3 py-2 text-sm font-medium ${tab === "categories" ? "border-[#111111] text-[#111111]" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
					Categories
				</Link>
			</div>
			{tab === "categories" ? <CategoriesContent /> : <IngredientsContent />}
		</>
	);
}

export default function InventoryIngredientsPage({
	searchParams,
}: {
	searchParams: Promise<{ tab?: string }>;
}) {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div>
				<p className="text-xs font-medium uppercase tracking-wider text-gray-500">Inventory</p>
				<h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111111]">Ingredients</h1>
				<p className="mt-1 text-sm text-gray-500">
					Manage ingredients, categories, and purchase unit conversions.
				</p>
			</div>
			<Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-gray-100" />}>
				<IngredientsTabs searchParams={searchParams} />
			</Suspense>
		</div>
	);
}
