"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { createMenuItemAction, updateMenuItemAction } from "../actions";
import type { MenuCategoryOption, MenuItemCardData } from "../types";
import { MenuImageUploader } from "./menu-image-uploader";

type MenuItemFormProps =
	| {
			mode: "create";
			categories: MenuCategoryOption[];
	  }
	| {
			mode: "edit";
			item: MenuItemCardData;
			categories: MenuCategoryOption[];
	  };

export function MenuItemForm(props: MenuItemFormProps) {
	const initialItem = props.mode === "edit" ? props.item : null;
	const boundAction =
		props.mode === "edit"
			? updateMenuItemAction.bind(null, props.item.id)
			: createMenuItemAction;

	const [state, formAction, isPending] = useActionState(boundAction, {
		error: null,
	});

	// Controlled state preserves user edits and uploaded preview if server validation fails.
	const [name, setName] = useState(initialItem?.name ?? "");
	const [price, setPrice] = useState(
		initialItem ? String(initialItem.price) : "0",
	);
	const [menuId, setMenuId] = useState(
		initialItem?.menuId ? String(initialItem.menuId) : "",
	);
	const [description, setDescription] = useState(
		initialItem?.description ?? "",
	);
	const [sku, setSku] = useState(initialItem?.sku ?? "");
	const [sortOrder, setSortOrder] = useState(
		initialItem ? String(initialItem.sortOrder) : "0",
	);
	const [isActive, setIsActive] = useState(initialItem?.isActive ?? true);
	const [imageUrl, setImageUrl] = useState(initialItem?.imageUrl ?? "");
	const [imageKey, setImageKey] = useState(initialItem?.imageKey ?? "");
	const [isUploading, setIsUploading] = useState(false);

	const submitDisabled = isPending || isUploading;

	return (
		<form action={formAction} className="space-y-6">
			<input type="hidden" name="imageUrl" value={imageUrl} />
			<input type="hidden" name="imageKey" value={imageKey} />

			{state.error ? (
				<div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
					{state.error}
				</div>
			) : null}

			<div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
				<div className="space-y-6">
					<section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
						<h2 className="text-sm font-semibold text-[#111111]">
							Gambar Menu
						</h2>
						<p className="mt-1 mb-4 text-xs text-gray-500">
							Foto tampil di bagian atas card menu.
						</p>
						<MenuImageUploader
							imageUrl={imageUrl}
							onChange={(next) => {
								setImageUrl(next.imageUrl);
								setImageKey(next.imageKey);
							}}
							onUploadingChange={setIsUploading}
							disabled={isPending}
						/>
					</section>

					<section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
						<h2 className="text-sm font-semibold text-[#111111]">
							Status Menu
						</h2>
						<label className="mt-3 flex cursor-pointer items-start gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3">
							<input
								name="isActive"
								type="checkbox"
								checked={isActive}
								onChange={(event) => setIsActive(event.target.checked)}
								className="mt-0.5 h-4 w-4 accent-[#111111]"
							/>
							<span className="space-y-0.5">
								<span className="block text-sm font-medium text-[#111111]">
									Menu Aktif
								</span>
								<span className="block text-xs text-gray-500">
									Jika dimatikan, card akan ditandai dengan badge Nonaktif.
								</span>
							</span>
						</label>
					</section>
				</div>

				<section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
					<div className="mb-4">
						<h2 className="text-sm font-semibold text-[#111111]">
							Informasi Menu
						</h2>
						<p className="mt-1 text-xs text-gray-500">
							Harga disimpan dalam rupiah bulat (tanpa desimal).
						</p>
					</div>

					<div className="space-y-4">
						<label className="block space-y-1.5">
							<span className="text-xs font-medium text-gray-700">
								Nama Menu <span className="text-red-500">*</span>
							</span>
							<input
								name="name"
								value={name}
								onChange={(event) => setName(event.target.value)}
								required
								placeholder="Contoh: Iced Matcha Latte"
								className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
							/>
						</label>

						<div className="grid gap-4 sm:grid-cols-2">
							<label className="block space-y-1.5">
								<span className="text-xs font-medium text-gray-700">
									Harga (Rp) <span className="text-red-500">*</span>
								</span>
								<input
									name="price"
									type="number"
									min={0}
									step={1}
									value={price}
									onChange={(event) => setPrice(event.target.value)}
									required
									className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
								/>
							</label>

							<label className="block space-y-1.5">
								<span className="text-xs font-medium text-gray-700">
									Kategori
								</span>
								<select
									name="menuId"
									value={menuId}
									onChange={(event) => setMenuId(event.target.value)}
									className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
								>
									<option value="">Tanpa kategori</option>
									{props.categories.map((category) => (
										<option key={category.id} value={String(category.id)}>
											{category.name}
										</option>
									))}
								</select>
							</label>
						</div>

						<label className="block space-y-1.5">
							<span className="text-xs font-medium text-gray-700">
								Deskripsi Singkat
							</span>
							<textarea
								name="description"
								value={description}
								onChange={(event) => setDescription(event.target.value)}
								rows={4}
								placeholder="Tuliskan deskripsi singkat menu (2 baris pertama tampil di card)..."
								className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
							/>
						</label>

						<div className="grid gap-4 sm:grid-cols-2">
							<label className="block space-y-1.5">
								<span className="text-xs font-medium text-gray-700">
									SKU (Opsional)
								</span>
								<input
									name="sku"
									value={sku}
									onChange={(event) => setSku(event.target.value)}
									placeholder="Contoh: M-MATCHA-01"
									className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
								/>
							</label>

							<label className="block space-y-1.5">
								<span className="text-xs font-medium text-gray-700">
									Urutan Tampil (Sort Order)
								</span>
								<input
									name="sortOrder"
									type="number"
									min={0}
									step={1}
									value={sortOrder}
									onChange={(event) => setSortOrder(event.target.value)}
									className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#111111] outline-none transition focus:border-[#111111]"
								/>
							</label>
						</div>
					</div>
				</section>
			</div>

			<div className="flex flex-col-reverse gap-3 border-t border-[#E5E7EB] pt-5 sm:flex-row sm:items-center sm:justify-end">
				<Link
					href="/Dashboard/Menu/Items"
					className="inline-flex items-center justify-center rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
				>
					Batal
				</Link>
				<button
					type="submit"
					disabled={submitDisabled}
					className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-[#111111] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
				>
					{isUploading
						? "Mengunggah gambar..."
						: isPending
							? "Menyimpan..."
							: props.mode === "edit"
								? "Simpan Perubahan"
								: "Simpan Menu"}
				</button>
			</div>
		</form>
	);
}
