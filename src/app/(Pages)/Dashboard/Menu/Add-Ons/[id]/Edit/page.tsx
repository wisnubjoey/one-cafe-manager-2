import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { MenuAddOnForm } from "@/modules/menu/add-ons/components/menu-add-on-form";
import { getMenuAddOnById } from "@/modules/menu/add-ons/service";
import { parsePositiveIntId } from "@/modules/menu/add-ons/validation";

export const metadata: Metadata = {
	title: "Edit Add-on",
	description: "Perbarui detail dan gambar menu add-on",
};

async function EditMenuAddOnContent({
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

	const addOn = await getMenuAddOnById(id);
	if (!addOn) {
		notFound();
	}

	return <MenuAddOnForm mode="edit" addOn={addOn} />;
}

export default function EditMenuAddOnPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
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
					Edit Add-on
				</h1>
				<p className="mt-1 text-sm text-gray-500">
					Perbarui foto, harga, deskripsi, atau status add-on.
				</p>
			</div>

			<Suspense
				fallback={<div className="h-96 animate-pulse rounded-xl bg-gray-100" />}
			>
				<EditMenuAddOnContent params={params} />
			</Suspense>
		</div>
	);
}
