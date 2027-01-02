import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Plus } from "lucide-react";
import { PosSyncWarning } from "@/modules/menu/components/pos-sync-warning";
import { getUnsyncedPosMenuItems } from "@/modules/menu/pos-sync";
import {
	syncAllPosItemsToMenuAction,
	syncPosItemToMenuAction,
} from "@/modules/menu/pos-sync-actions";
import { MenuItemsGrid } from "@/modules/menu/items/components/menu-items-grid";
import {
	listMenuCategories,
	listMenuItems,
} from "@/modules/menu/items/service";

export const metadata: Metadata = {
	title: "Menu Items",
	description: "Kelola daftar menu cafe dalam tampilan card",
};

function MenuItemsGridSkeleton() {
	return (
		<div className="space-y-4">
			<div className="h-24 animate-pulse rounded-xl bg-gray-100" />
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
				{Array.from({ length: 8 }).map((_, idx) => (
					<div
						key={idx}
						className="h-72 animate-pulse rounded-xl bg-gray-100"
					/>
				))}
			</div>
		</div>
	);
}

async function MenuItemsContent({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	await connection();
	const params = await searchParams;
	const firstValue = (value: string | string[] | undefined) =>
		Array.isArray(value) ? value[0] : value;

	const notice = firstValue(params.notice);
	const error = firstValue(params.error);

	const [items, categories, unsyncedPosItems] = await Promise.all([
		listMenuItems(),
		listMenuCategories(),
		getUnsyncedPosMenuItems(),
	]);

	return (
		<>
			{notice ? (
				<div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
					{notice}
				</div>
			) : null}
			{error ? (
				<div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
					{error}
				</div>
			) : null}

			<PosSyncWarning
				defaultExpanded={false}
				items={unsyncedPosItems}
				syncSingleAction={syncPosItemToMenuAction}
				syncAllAction={syncAllPosItemsToMenuAction}
			/>

			<MenuItemsGrid items={items} categories={categories} />
		</>
	);
}

export default function MenuItemsPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<p className="text-xs font-medium uppercase tracking-wider text-gray-500">
						Menu
					</p>
					<h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111111]">
						Items
					</h1>
					<p className="mt-1 text-sm text-gray-500">
						Kelola daftar menu cafe lengkap dengan gambar dan deskripsi singkat.
					</p>
				</div>

				<Link
					href="/Dashboard/Menu/Items/New"
					className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-black sm:shrink-0"
				>
					<Plus className="h-4 w-4" />
					<span>Tambah Menu</span>
				</Link>
			</div>

			<Suspense fallback={<MenuItemsGridSkeleton />}>
				<MenuItemsContent searchParams={searchParams} />
			</Suspense>
		</div>
	);
}
