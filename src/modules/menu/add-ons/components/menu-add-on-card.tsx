"use client";

import Image from "next/image";
import Link from "next/link";
import { Pencil, Sparkles, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MenuAddOnCardData } from "../types";
import { formatRupiah } from "../validation";

export function MenuAddOnCard({
	addOn,
	onRequestDelete,
}: {
	addOn: MenuAddOnCardData;
	onRequestDelete: (addOn: MenuAddOnCardData) => void;
}) {
	return (
		<article className="flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition hover:border-gray-300">
			<div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#F3F4F6] bg-[#FAFAFA]">
				{addOn.imageUrl ? (
					<Image
						src={addOn.imageUrl}
						alt={addOn.name}
						fill
						sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
						className={cn(
							"object-cover transition",
							!addOn.isActive && "opacity-65 grayscale-[30%]",
						)}
					/>
				) : (
					<div
						className={cn(
							"flex h-full w-full flex-col items-center justify-center gap-1.5 text-gray-400",
							!addOn.isActive && "opacity-65",
						)}
					>
						<Sparkles className="h-7 w-7 stroke-[1.5]" />
						<span className="text-[11px] font-medium">Tanpa gambar</span>
					</div>
				)}

				{!addOn.isActive ? (
					<span className="absolute right-2.5 top-2.5 rounded-full bg-neutral-900/80 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
						Nonaktif
					</span>
				) : null}
			</div>

			<div className="flex flex-1 flex-col p-4">
				<h3 className="line-clamp-1 text-sm font-semibold text-[#111111]">
					{addOn.name}
				</h3>

				<p className="mt-1 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-gray-500">
					{addOn.description ? (
						addOn.description
					) : (
						<span className="italic text-gray-400">Belum ada deskripsi.</span>
					)}
				</p>

				<p className="mt-3 text-sm font-semibold text-[#111111]">
					{formatRupiah(addOn.price)}
				</p>
			</div>

			<div className="flex items-center gap-2 border-t border-[#F3F4F6] px-4 py-3">
				<Link
					href={`/Dashboard/Menu/Add-Ons/${addOn.id}/Edit`}
					className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
				>
					<Pencil className="h-3.5 w-3.5" />
					<span>Edit</span>
				</Link>
				<button
					type="button"
					onClick={() => onRequestDelete(addOn)}
					className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
				>
					<Trash2 className="h-3.5 w-3.5" />
					<span>Delete</span>
				</button>
			</div>
		</article>
	);
}
