import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { MenuItemForm } from "@/modules/menu/items/components/menu-item-form";
import {
	getMenuItemById,
	listMenuCategories,
} from "@/modules/menu/items/service";
import { parsePositiveIntId } from "@/modules/menu/items/validation";

export const metadata: Metadata = {
	title: "Edit Menu",
	description: "Perbarui detail dan gambar menu item",
};

async function EditMenuItemContent({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	await connection();
	const { id: rawId } = await params;
	const id = parsePositiveIntId(rawId);
	if (id === null) {
		notFound();
	}

	const [item, categories] = await Promise.all([
		getMenuItemById(id),
		listMenuCategories(),
	]);

	if (!item) {
		notFound();
	}

	return <MenuItemForm mode="edit" item={item} categories={categories} />;
}

export default function EditMenuItemPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div>
				<Link
					href="/Dashboard/Menu/Items"
					className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition hover:text-[#111111]"
				>
					<ArrowLeft className="h-3.5 w-3.5" />
					<span>Kembali ke Menu Items</span>
				</Link>
				<h1 className="mt-2 text-2xl font-bold tracking-tight text-[#111111]">
					Edit Menu
				</h1>
				<p className="mt-1 text-sm text-gray-500">
					Perbarui foto, harga, deskripsi, atau status menu.
				</p>
			</div>

			<Suspense
				fallback={<div className="h-96 animate-pulse rounded-xl bg-gray-100" />}
			>
				<EditMenuItemContent params={params} />
			</Suspense>
		</div>
	);
}
