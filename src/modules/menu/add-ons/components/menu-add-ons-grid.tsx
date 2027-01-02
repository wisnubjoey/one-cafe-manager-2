"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, Sparkles, X } from "lucide-react";
import { deleteMenuAddOnAction } from "../actions";
import type { MenuAddOnCardData, MenuAddOnStatusFilter } from "../types";
import { filterMenuAddOns } from "../validation";
import { MenuAddOnCard } from "./menu-add-on-card";

export function MenuAddOnsGrid({ addOns }: { addOns: MenuAddOnCardData[] }) {
	const router = useRouter();
	const [query, setQuery] = useState("");
	const [status, setStatus] = useState<MenuAddOnStatusFilter>("all");
	const [deleteTarget, setDeleteTarget] = useState<MenuAddOnCardData | null>(
		null,
	);
	const [feedback, setFeedback] = useState<{
		type: "notice" | "error";
		message: string;
	} | null>(null);
	const [isDeleting, startDeleteTransition] = useTransition();

	const filteredAddOns = filterMenuAddOns(addOns, { query, status });
	const hasActiveFilter = query.trim() !== "" || status !== "all";

	useEffect(() => {
		if (!deleteTarget) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && !isDeleting) {
				setDeleteTarget(null);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [deleteTarget, isDeleting]);

	function resetFilters() {
		setQuery("");
		setStatus("all");
	}

	function handleConfirmDelete() {
		if (!deleteTarget) return;
		const target = deleteTarget;
		startDeleteTransition(async () => {
			const result = await deleteMenuAddOnAction(target.id);
			setDeleteTarget(null);
			if (result.ok) {
				setFeedback({ type: "notice", message: result.message });
				router.refresh();
			} else {
				setFeedback({ type: "error", message: result.error });
			}
		});
	}

	return (
		<div className="space-y-4">
			{feedback ? (
				<div
					className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
						feedback.type === "notice"
							? "border-emerald-200 bg-emerald-50 text-emerald-800"
							: "border-red-200 bg-red-50 text-red-800"
					}`}
				>
					<span>{feedback.message}</span>
					<button
						type="button"
						onClick={() => setFeedback(null)}
						aria-label="Tutup notifikasi"
						className="cursor-pointer rounded p-0.5 opacity-70 transition hover:opacity-100"
					>
						<X className="h-4 w-4" />
					</button>
				</div>
			) : null}

			<section className="rounded-xl border border-[#E5E7EB] bg-white p-4">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
					<div className="relative flex-1">
						<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
						<input
							type="search"
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder="Cari nama add-on atau SKU..."
							aria-label="Cari add-on"
							className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-9 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
						/>
						{query ? (
							<button
								type="button"
								onClick={() => setQuery("")}
								aria-label="Hapus pencarian"
								className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-gray-400 hover:text-gray-700"
							>
								<X className="h-4 w-4" />
							</button>
						) : null}
					</div>

					<select
						value={status}
						onChange={(event) =>
							setStatus(event.target.value as MenuAddOnStatusFilter)
						}
						aria-label="Filter status"
						className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
					>
						<option value="all">Semua Status</option>
						<option value="active">Aktif</option>
						<option value="inactive">Nonaktif</option>
					</select>
				</div>

				<div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
					<span>
						Menampilkan {filteredAddOns.length} dari {addOns.length} add-on
					</span>
					{hasActiveFilter ? (
						<button
							type="button"
							onClick={resetFilters}
							className="cursor-pointer font-medium text-[#111111] underline-offset-4 hover:underline"
						>
							Reset filter
						</button>
					) : null}
				</div>
			</section>

			{addOns.length === 0 ? (
				<div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E5E7EB] bg-white px-6 py-16 text-center">
					<div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FAFAFA] text-gray-400">
						<Sparkles className="h-6 w-6 stroke-[1.5]" />
					</div>
					<h2 className="mt-4 text-sm font-semibold text-[#111111]">
						Belum ada add-on
					</h2>
					<p className="mt-1 text-xs text-gray-500">
						Tambahkan pilihan tambahan menu seperti extra shot, susu oat, atau
						topping lainnya.
					</p>
					<Link
						href="/Dashboard/Menu/Add-Ons/New"
						className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-4 py-2 text-xs font-medium text-white transition hover:bg-black"
					>
						<Plus className="h-3.5 w-3.5" />
						<span>Tambah Add-on Pertama</span>
					</Link>
				</div>
			) : filteredAddOns.length === 0 ? (
				<div className="flex flex-col items-center justify-center rounded-xl border border-[#E5E7EB] bg-white px-6 py-14 text-center">
					<p className="text-sm font-medium text-[#111111]">
						Tidak ada add-on yang cocok dengan filter.
					</p>
					<p className="mt-1 text-xs text-gray-500">
						Coba ubah kata kunci pencarian atau status.
					</p>
					<button
						type="button"
						onClick={resetFilters}
						className="mt-4 cursor-pointer rounded-lg border border-[#E5E7EB] px-3.5 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
					>
						Reset Filter
					</button>
				</div>
			) : (
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{filteredAddOns.map((addOn) => (
						<MenuAddOnCard
							key={addOn.id}
							addOn={addOn}
							onRequestDelete={setDeleteTarget}
						/>
					))}
				</div>
			)}

			{deleteTarget ? (
				<div
					role="dialog"
					aria-modal="true"
					aria-labelledby="delete-add-on-title"
					onClick={(event) => {
						if (event.target === event.currentTarget && !isDeleting) {
							setDeleteTarget(null);
						}
					}}
					className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
				>
					<div className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-lg">
						<h2
							id="delete-add-on-title"
							className="text-base font-semibold text-[#111111]"
						>
							Hapus Add-on Permanen?
						</h2>
						<p className="mt-2 text-sm text-gray-600">
							Add-on{" "}
							<span className="font-semibold text-[#111111]">
								{deleteTarget.name}
							</span>{" "}
							akan dihapus permanen dari daftar add-on
							{deleteTarget.imageKey
								? " beserta foto yang tersimpan"
								: ""}
							. Aksi ini tidak dapat dibatalkan.
						</p>
						<div className="mt-5 flex items-center justify-end gap-2.5">
							<button
								type="button"
								disabled={isDeleting}
								onClick={() => setDeleteTarget(null)}
								className="cursor-pointer rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
							>
								Batal
							</button>
							<button
								type="button"
								disabled={isDeleting}
								onClick={handleConfirmDelete}
								className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
							>
								{isDeleting ? "Menghapus..." : "Ya, Hapus"}
							</button>
						</div>
					</div>
				</div>
			) : null}
		</div>
	);
}
