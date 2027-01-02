import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MenuAddOnForm } from "@/modules/menu/add-ons/components/menu-add-on-form";

export const metadata: Metadata = {
	title: "Tambah Add-on",
	description: "Buat add-on menu baru beserta foto dan deskripsi singkat",
};

export default function NewMenuAddOnPage() {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div>
				<Link
					href="/Dashboard/Menu/Add-Ons"
					className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition hover:text-[#111111]"
				>
					<ArrowLeft className="h-3.5 w-3.5" />
					<span>Kembali ke Add-ons</span>
				</Link>
				<h1 className="mt-2 text-2xl font-bold tracking-tight text-[#111111]">
					Tambah Add-on
				</h1>
				<p className="mt-1 text-sm text-gray-500">
					Tambahkan pilihan add-on baru beserta gambar, harga, dan deskripsi
					singkat.
				</p>
			</div>

			<MenuAddOnForm mode="create" />
		</div>
	);
}
