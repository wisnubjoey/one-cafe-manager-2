"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Search, Trash2, X } from "lucide-react";
import {
	createMenuCategoryAction,
	deleteMenuCategoryAction,
	updateMenuCategoryAction,
} from "../actions";
import type { MenuCategoryListItem } from "../types";
import { filterMenuCategories } from "../validation";

export function CategoriesManager({
	categories,
}: {
	categories: MenuCategoryListItem[];
}) {
	const router = useRouter();
	const [query, setQuery] = useState("");
	const [editingId, setEditingId] = useState<number | null>(null);
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [sortOrder, setSortOrder] = useState("0");
	const [isActive, setIsActive] = useState(true);
	const [deleteTarget, setDeleteTarget] =
		useState<MenuCategoryListItem | null>(null);
	const [feedback, setFeedback] = useState<{
		type: "notice" | "error";
		message: string;
	} | null>(null);
	const [isPending, startTransition] = useTransition();

	const filteredCategories = filterMenuCategories(categories, query);

	useEffect(() => {
		if (!deleteTarget) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && !isPending) {
				setDeleteTarget(null);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [deleteTarget, isPending]);

	function resetForm() {
		setEditingId(null);
		setName("");
		setDescription("");
		setSortOrder("0");
		setIsActive(true);
	}

	function startEdit(category: MenuCategoryListItem) {
		setEditingId(category.id);
		setName(category.name);
		setDescription(category.description ?? "");
		setSortOrder(String(category.sortOrder));
		setIsActive(category.isActive);
		setFeedback(null);
	}

	function handleSubmit(event: React.FormEvent) {
		event.preventDefault();
		setFeedback(null);
		const payload = {
			name,
			description,
			sortOrder,
			isActive,
		};

		startTransition(async () => {
			const result =
				editingId === null
					? await createMenuCategoryAction(payload)
					: await updateMenuCategoryAction(editingId, payload);

			if (!result.ok) {
				setFeedback({ type: "error", message: result.error });
				return;
			}

			setFeedback({ type: "notice", message: result.message });
			resetForm();
			router.refresh();
		});
	}

	function handleConfirmDelete() {
		if (!deleteTarget) return;
		const target = deleteTarget;

		startTransition(async () => {
			const result = await deleteMenuCategoryAction(target.id);
			setDeleteTarget(null);

			if (!result.ok) {
				setFeedback({ type: "error", message: result.error });
				return;
			}

			if (editingId === target.id) {
				resetForm();
			}
			setFeedback({ type: "notice", message: result.message });
			router.refresh();
		});
	}

	return (
		<div className="space-y-6">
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

			<div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
				<section className="h-fit rounded-xl border border-[#E5E7EB] bg-white p-5">
					<div className="mb-4 flex items-center justify-between gap-3">
						<div>
							<h2 className="text-base font-semibold text-[#111111]">
								{editingId !== null ? "Edit Kategori" : "Tambah Kategori"}
							</h2>
							<p className="mt-1 text-xs text-gray-500">
								Kelompokkan menu agar lebih mudah difilter.
							</p>
						</div>
						{editingId !== null ? (
							<button
								type="button"
								disabled={isPending}
								onClick={resetForm}
								className="cursor-pointer rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
							>
								Batal
							</button>
						) : null}
					</div>

					<form onSubmit={handleSubmit} className="space-y-4">
						<label className="block space-y-1.5">
							<span className="text-xs font-medium text-gray-700">
								Nama Kategori <span className="text-red-500">*</span>
							</span>
							<input
								value={name}
								onChange={(event) => setName(event.target.value)}
								placeholder="Contoh: Signature Coffee"
								required
								className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
							/>
						</label>

						<label className="block space-y-1.5">
							<span className="text-xs font-medium text-gray-700">
								Deskripsi Singkat (Opsional)
							</span>
							<textarea
								value={description}
								onChange={(event) => setDescription(event.target.value)}
								rows={3}
								placeholder="Catatan singkat kategori..."
								className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
							/>
						</label>

						<label className="block space-y-1.5">
							<span className="text-xs font-medium text-gray-700">
								Urutan Tampil (Sort Order)
							</span>
							<input
								type="number"
								min={0}
								step={1}
								value={sortOrder}
								onChange={(event) => setSortOrder(event.target.value)}
								className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
							/>
						</label>

						<label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2.5 text-sm text-[#111111]">
							<input
								type="checkbox"
								checked={isActive}
								onChange={(event) => setIsActive(event.target.checked)}
								className="h-4 w-4 accent-[#111111]"
							/>
							<span className="text-xs font-medium">Kategori Aktif</span>
						</label>

						<button
							type="submit"
							disabled={isPending}
							className="w-full cursor-pointer rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
						>
							{isPending
								? "Menyimpan..."
								: editingId !== null
									? "Simpan Perubahan"
									: "Tambah Kategori"}
						</button>
					</form>
				</section>

				<section className="rounded-xl border border-[#E5E7EB] bg-white">
					<div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
						<div>
							<h2 className="text-base font-semibold text-[#111111]">
								Daftar Kategori
							</h2>
							<p className="text-xs text-gray-500">
								{categories.length} kategori terdaftar
							</p>
						</div>

						<div className="relative w-full sm:w-64">
							<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
							<input
								type="search"
								value={query}
								onChange={(event) => setQuery(event.target.value)}
								placeholder="Cari kategori..."
								aria-label="Cari kategori"
								className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-8 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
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
					</div>

					<div className="overflow-x-auto">
						<table className="min-w-full text-sm">
							<thead className="bg-[#FAFAFA] text-left text-xs text-gray-500">
								<tr>
									<th className="px-4 py-3 font-medium">Nama</th>
									<th className="px-4 py-3 font-medium">Menu Item</th>
									<th className="px-4 py-3 font-medium">Urutan</th>
									<th className="px-4 py-3 font-medium">Status</th>
									<th className="px-4 py-3 font-medium">Aksi</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[#F0F0F0]">
								{filteredCategories.map((category) => {
									const isInUse = category.itemCount > 0;
									return (
										<tr key={category.id}>
											<td className="px-4 py-3">
												<div className="font-medium text-[#111111]">
													{category.name}
												</div>
												{category.description ? (
													<div className="mt-0.5 line-clamp-1 text-xs text-gray-500">
														{category.description}
													</div>
												) : null}
											</td>
											<td className="px-4 py-3 text-gray-700">
												{category.itemCount}
											</td>
											<td className="px-4 py-3 text-gray-700">
												{category.sortOrder}
											</td>
											<td className="px-4 py-3">
												<span
													className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
														category.isActive
															? "border-emerald-200 bg-emerald-50 text-emerald-700"
															: "border-gray-200 bg-gray-50 text-gray-600"
													}`}
												>
													{category.isActive ? "Aktif" : "Nonaktif"}
												</span>
											</td>
											<td className="px-4 py-3">
												<div className="flex items-center gap-2">
													<button
														type="button"
														disabled={isPending}
														onClick={() => startEdit(category)}
														className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E5E7EB] px-2.5 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
													>
														<Pencil className="h-3.5 w-3.5" />
														<span>Edit</span>
													</button>
													<button
														type="button"
														disabled={isPending || isInUse}
														onClick={() => setDeleteTarget(category)}
														title={
															isInUse
																? `Kategori masih digunakan oleh ${category.itemCount} menu item`
																: "Hapus kategori"
														}
														className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
													>
														<Trash2 className="h-3.5 w-3.5" />
														<span>Delete</span>
													</button>
												</div>
											</td>
										</tr>
									);
								})}

								{filteredCategories.length === 0 ? (
									<tr>
										<td
											colSpan={5}
											className="px-4 py-12 text-center text-sm text-gray-400"
										>
											{categories.length === 0
												? "Belum ada kategori menu."
												: "Tidak ada kategori yang cocok dengan pencarian."}
										</td>
									</tr>
								) : null}
							</tbody>
						</table>
					</div>
				</section>
			</div>

			{deleteTarget ? (
				<div
					role="dialog"
					aria-modal="true"
					aria-labelledby="delete-category-title"
					onClick={(event) => {
						if (event.target === event.currentTarget && !isPending) {
							setDeleteTarget(null);
						}
					}}
					className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
				>
					<div className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-lg">
						<h2
							id="delete-category-title"
							className="text-base font-semibold text-[#111111]"
						>
							Hapus Kategori Permanen?
						</h2>
						<p className="mt-2 text-sm text-gray-600">
							Kategori{" "}
							<span className="font-semibold text-[#111111]">
								{deleteTarget.name}
							</span>{" "}
							akan dihapus permanen. Aksi ini tidak dapat dibatalkan.
						</p>
						<div className="mt-5 flex items-center justify-end gap-2.5">
							<button
								type="button"
								disabled={isPending}
								onClick={() => setDeleteTarget(null)}
								className="cursor-pointer rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
							>
								Batal
							</button>
							<button
								type="button"
								disabled={isPending}
								onClick={handleConfirmDelete}
								className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
							>
								{isPending ? "Menghapus..." : "Ya, Hapus"}
							</button>
						</div>
					</div>
				</div>
			) : null}
		</div>
	);
}
