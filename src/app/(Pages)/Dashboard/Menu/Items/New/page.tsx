import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { MenuItemForm } from "@/modules/menu/items/components/menu-item-form";
import { listMenuCategories } from "@/modules/menu/items/service";

export const metadata: Metadata = {
	title: "Tambah Menu",
	description: "Buat item menu baru beserta foto dan deskripsi singkat",
};

async function NewMenuItemContent() {
	await connection();
	const categories = await listMenuCategories();

	return <MenuItemForm mode="create" categories={categories} />;
}

export default function NewMenuItemPage() {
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
					Tambah Menu
				</h1>
				<p className="mt-1 text-sm text-gray-500">
					Tambahkan menu baru beserta gambar, harga, dan deskripsi singkat.
				</p>
			</div>

			<Suspense
				fallback={<div className="h-96 animate-pulse rounded-xl bg-gray-100" />}
			>
				<NewMenuItemContent />
			</Suspense>
		</div>
	);
}
