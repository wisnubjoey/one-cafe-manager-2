"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, UtensilsCrossed, X } from "lucide-react";
import { deleteMenuItemAction } from "../actions";
import type {
	MenuCategoryOption,
	MenuItemCardData,
	MenuItemStatusFilter,
} from "../types";
import { filterMenuItems } from "../validation";
import { MenuItemCard } from "./menu-item-card";

export function MenuItemsGrid({
	items,
	categories,
}: {
	items: MenuItemCardData[];
	categories: MenuCategoryOption[];
}) {
	const router = useRouter();
	const [query, setQuery] = useState("");
	const [categoryId, setCategoryId] = useState("all");
	const [status, setStatus] = useState<MenuItemStatusFilter>("all");
	const [deleteTarget, setDeleteTarget] = useState<MenuItemCardData | null>(
		null,
	);
	const [feedback, setFeedback] = useState<{
		type: "notice" | "error";
		message: string;
	} | null>(null);
	const [isDeleting, startDeleteTransition] = useTransition();

	const filteredItems = filterMenuItems(items, { query, categoryId, status });
	const hasActiveFilter =
		query.trim() !== "" || categoryId !== "all" || status !== "all";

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
		setCategoryId("all");
		setStatus("all");
	}

	function handleConfirmDelete() {
		if (!deleteTarget) return;
		const target = deleteTarget;
		startDeleteTransition(async () => {
			const result = await deleteMenuItemAction(target.id);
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
				<div className="flex flex-col gap-3 lg:flex-row lg:items-center">
					<div className="relative flex-1">
						<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
						<input
							type="search"
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder="Cari nama menu atau SKU..."
							aria-label="Cari menu"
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

					<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
						<select
							value={categoryId}
							onChange={(event) => setCategoryId(event.target.value)}
							aria-label="Filter kategori"
							className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
						>
							<option value="all">Semua Kategori</option>
							{categories.map((category) => (
								<option key={category.id} value={String(category.id)}>
									{category.name}
								</option>
							))}
							<option value="uncategorized">Tanpa Kategori</option>
						</select>

						<select
							value={status}
							onChange={(event) =>
								setStatus(event.target.value as MenuItemStatusFilter)
							}
							aria-label="Filter status"
							className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
						>
							<option value="all">Semua Status</option>
							<option value="active">Aktif</option>
							<option value="inactive">Nonaktif</option>
						</select>
					</div>
				</div>

				<div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
					<span>
						Menampilkan {filteredItems.length} dari {items.length} menu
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

			{items.length === 0 ? (
				<div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E5E7EB] bg-white px-6 py-16 text-center">
					<div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FAFAFA] text-gray-400">
						<UtensilsCrossed className="h-6 w-6 stroke-[1.5]" />
					</div>
					<h2 className="mt-4 text-sm font-semibold text-[#111111]">
						Belum ada menu item
					</h2>
					<p className="mt-1 text-xs text-gray-500">
						Mulai tambahkan menu cafe lengkap dengan foto dan deskripsi singkat.
					</p>
					<Link
						href="/Dashboard/Menu/Items/New"
						className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-4 py-2 text-xs font-medium text-white transition hover:bg-black"
					>
						<Plus className="h-3.5 w-3.5" />
						<span>Tambah Menu Pertama</span>
					</Link>
				</div>
			) : filteredItems.length === 0 ? (
				<div className="flex flex-col items-center justify-center rounded-xl border border-[#E5E7EB] bg-white px-6 py-14 text-center">
					<p className="text-sm font-medium text-[#111111]">
						Tidak ada menu yang cocok dengan filter.
					</p>
					<p className="mt-1 text-xs text-gray-500">
						Coba ubah kata kunci pencarian, kategori, atau status.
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
					{filteredItems.map((item) => (
						<MenuItemCard
							key={item.id}
							item={item}
							onRequestDelete={setDeleteTarget}
						/>
					))}
				</div>
			)}

			{deleteTarget ? (
				<div
					role="dialog"
					aria-modal="true"
					aria-labelledby="delete-menu-title"
					onClick={(event) => {
						if (event.target === event.currentTarget && !isDeleting) {
							setDeleteTarget(null);
						}
					}}
					className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
				>
					<div className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-lg">
						<h2
							id="delete-menu-title"
							className="text-base font-semibold text-[#111111]"
						>
							Hapus Menu Permanen?
						</h2>
						<p className="mt-2 text-sm text-gray-600">
							Menu{" "}
							<span className="font-semibold text-[#111111]">
								{deleteTarget.name}
							</span>{" "}
							akan dihapus permanen dari daftar menu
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
