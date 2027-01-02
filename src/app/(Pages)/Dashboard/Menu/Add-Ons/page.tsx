import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Plus } from "lucide-react";
import { MenuAddOnsGrid } from "@/modules/menu/add-ons/components/menu-add-ons-grid";
import { listMenuAddOns } from "@/modules/menu/add-ons/service";

export const metadata: Metadata = {
	title: "Menu Add-ons",
	description: "Kelola daftar add-on menu cafe dalam tampilan card",
};

function MenuAddOnsGridSkeleton() {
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

async function MenuAddOnsContent({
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

	const addOns = await listMenuAddOns();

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

			<MenuAddOnsGrid addOns={addOns} />
		</>
	);
}

export default function MenuAddOnsPage({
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
						Add-ons
					</h1>
					<p className="mt-1 text-sm text-gray-500">
						Kelola tambahan menu cafe lengkap dengan gambar dan deskripsi
						singkat.
					</p>
				</div>

				<Link
					href="/Dashboard/Menu/Add-Ons/New"
					className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-black sm:shrink-0"
				>
					<Plus className="h-4 w-4" />
					<span>Tambah Add-on</span>
				</Link>
			</div>

			<Suspense fallback={<MenuAddOnsGridSkeleton />}>
				<MenuAddOnsContent searchParams={searchParams} />
			</Suspense>
		</div>
	);
}
