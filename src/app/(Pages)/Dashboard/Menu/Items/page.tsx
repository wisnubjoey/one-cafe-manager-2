import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { menus, menuItems } from "@/db/schema/menu";
import { PosSyncWarning } from "@/modules/menu/components/pos-sync-warning";
import { getUnsyncedPosMenuItems } from "@/modules/menu/pos-sync";
import {
	syncAllPosItemsToMenuAction,
	syncPosItemToMenuAction,
} from "@/modules/menu/pos-sync-actions";

export const metadata: Metadata = {
	title: "Menu Items",
	description: "Manage the items available on your menu",
};

const BASE_PATH = "/Dashboard/Menu/Items";

function redirectToItems(params: Record<string, string>): never {
	redirect(`${BASE_PATH}?${new URLSearchParams(params).toString()}`);
}

function getDbErrorCode(error: unknown): string | undefined {
	if (typeof error !== "object" || error === null) return undefined;
	const maybe = error as { code?: unknown; cause?: unknown };
	if (typeof maybe.code === "string") return maybe.code;
	return getDbErrorCode(maybe.cause);
}

function describeSaveError(error: unknown): string {
	if (error instanceof Error && error.message === "Menu item not found.") {
		return error.message;
	}
	const message = error instanceof Error ? error.message : "";
	const cause = error instanceof Error && error.cause ? String(error.cause) : "";
	const detail = `${message} ${cause}`;
	const code = getDbErrorCode(error);
	if (code === "23505" && detail.toLowerCase().includes("sku")) {
		return "SKU is already used by another menu item.";
	}
	if (code === "23505") return "Another menu item already uses the same unique value.";
	if (code === "23503") return "Selected category no longer exists.";
	return "Failed to save menu item. Please try again.";
}

function formatRupiah(value: number): string {
	const sign = value < 0 ? "-" : "";
	const grouped = Math.abs(value)
		.toString()
		.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
	return `${sign}Rp ${grouped}`;
}

async function saveMenuItem(formData: FormData) {
	"use server";

	const idRaw = String(formData.get("id") ?? "").trim();
	const id = idRaw ? Number(idRaw) : null;
	if (idRaw && (id === null || !Number.isInteger(id) || id <= 0)) {
		redirectToItems({ error: "Invalid menu item." });
	}
	const editParams: Record<string, string> = id ? { edit: String(id) } : {};

	const name = String(formData.get("name") ?? "").trim();
	if (!name) redirectToItems({ ...editParams, error: "Name is required." });

	const sku = String(formData.get("sku") ?? "").trim();
	const description = String(formData.get("description") ?? "").trim();

	const priceRaw = String(formData.get("price") ?? "").trim();
	const price = Number(priceRaw);
	if (!priceRaw || !Number.isInteger(price) || price < 0) {
		redirectToItems({
			...editParams,
			error: "Price must be a whole number of 0 or more.",
		});
	}

	const sortOrderRaw = String(formData.get("sortOrder") ?? "").trim();
	const sortOrder = sortOrderRaw === "" ? 0 : Number(sortOrderRaw);
	if (!Number.isInteger(sortOrder) || sortOrder < 0) {
		redirectToItems({
			...editParams,
			error: "Sort order must be a whole number of 0 or more.",
		});
	}

	const menuIdRaw = String(formData.get("menuId") ?? "").trim();
	const menuId = menuIdRaw ? Number(menuIdRaw) : null;
	if (menuId !== null && (!Number.isInteger(menuId) || menuId <= 0)) {
		redirectToItems({ ...editParams, error: "Invalid category." });
	}

	const values = {
		menuId,
		sku: sku || null,
		name,
		description: description || null,
		price,
		sortOrder,
		isActive: formData.get("isActive") === "on",
	};

	let saveError: string | null = null;
	try {
		if (id) {
			const [row] = await db
				.update(menuItems)
				.set(values)
				.where(and(eq(menuItems.id, id), isNull(menuItems.deletedAt)))
				.returning({ id: menuItems.id });
			if (!row) throw new Error("Menu item not found.");
		} else {
			await db.insert(menuItems).values(values);
		}
	} catch (error) {
		saveError = describeSaveError(error);
	}

	if (saveError) {
		redirectToItems({ ...editParams, error: saveError });
	}

	revalidatePath(BASE_PATH);
	redirectToItems({ notice: id ? "Menu item updated." : "Menu item added." });
}

async function deleteMenuItem(formData: FormData) {
	"use server";

	const idRaw = String(formData.get("id") ?? "").trim();
	const id = Number(idRaw);
	if (!idRaw || !Number.isInteger(id) || id <= 0) {
		redirectToItems({ error: "Invalid menu item." });
	}

	let deleted = false;
	let deleteError: string | null = null;
	try {
		const [row] = await db
			.update(menuItems)
			.set({ isActive: false, deletedAt: new Date() })
			.where(and(eq(menuItems.id, id), isNull(menuItems.deletedAt)))
			.returning({ id: menuItems.id });
		deleted = Boolean(row);
	} catch {
		deleteError = "Failed to delete menu item. Please try again.";
	}

	if (deleteError) redirectToItems({ error: deleteError });
	if (!deleted) redirectToItems({ error: "Menu item not found." });

	revalidatePath(BASE_PATH);
	redirectToItems({ notice: "Menu item deleted." });
}

async function MenuItemsContent({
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
	const editRaw = firstValue(params.edit);
	const editId = editRaw ? Number(editRaw) : null;

	const [items, categories, unsyncedPosItems] = await Promise.all([
		db
			.select({
				id: menuItems.id,
				name: menuItems.name,
				sku: menuItems.sku,
				price: menuItems.price,
				description: menuItems.description,
				menuId: menuItems.menuId,
				sortOrder: menuItems.sortOrder,
				isActive: menuItems.isActive,
				categoryName: menus.name,
			})
			.from(menuItems)
			.leftJoin(menus, eq(menuItems.menuId, menus.id))
			.where(isNull(menuItems.deletedAt))
			.orderBy(asc(menuItems.sortOrder), asc(menuItems.name)),
		db
			.select({ id: menus.id, name: menus.name })
			.from(menus)
			.where(isNull(menus.deletedAt))
			.orderBy(asc(menus.sortOrder), asc(menus.name)),
		getUnsyncedPosMenuItems(),
	]);

	const editingItem =
		editId !== null && Number.isInteger(editId)
			? (items.find((item) => item.id === editId) ?? null)
			: null;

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

			<PosSyncWarning
				items={unsyncedPosItems}
				syncSingleAction={syncPosItemToMenuAction}
				syncAllAction={syncAllPosItemsToMenuAction}
			/>

			<div className="grid gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
				<section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
					<div className="mb-4 flex items-center justify-between gap-3">
						<div>
							<h2 className="text-base font-semibold text-[#111111]">
								{editingItem ? "Edit Item" : "Add Item"}
							</h2>
							<p className="mt-1 text-xs text-gray-500">
								Prices are stored as whole rupiah.
							</p>
						</div>
						{editingItem ? (
							<Link
								href={BASE_PATH}
								className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
							>
								Cancel
							</Link>
						) : null}
					</div>
					<form
						key={editingItem ? `edit-${editingItem.id}` : "create"}
						action={saveMenuItem}
						className="space-y-4"
					>
						{editingItem ? (
							<input type="hidden" name="id" value={editingItem.id} />
						) : null}
						<label className="block space-y-1">
							<span className="text-xs font-medium text-gray-700">Name</span>
							<input
								name="name"
								defaultValue={editingItem?.name ?? ""}
								required
								placeholder="Nasi Goreng"
								className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
							/>
						</label>
						<div className="grid gap-3 sm:grid-cols-2">
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">SKU</span>
								<input
									name="sku"
									defaultValue={editingItem?.sku ?? ""}
									placeholder="Optional"
									className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
								/>
							</label>
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Price (Rp)</span>
								<input
									name="price"
									type="number"
									min={0}
									step={1}
									defaultValue={editingItem?.price ?? 0}
									required
									className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
								/>
							</label>
						</div>
						<label className="block space-y-1">
							<span className="text-xs font-medium text-gray-700">Category</span>
							<select
								name="menuId"
								defaultValue={editingItem?.menuId ? String(editingItem.menuId) : ""}
								className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#111111]"
							>
								<option value="">No category</option>
								{categories.map((category) => (
									<option key={category.id} value={category.id}>
										{category.name}
									</option>
								))}
							</select>
						</label>
						<label className="block space-y-1">
							<span className="text-xs font-medium text-gray-700">Description</span>
							<textarea
								name="description"
								defaultValue={editingItem?.description ?? ""}
								rows={3}
								placeholder="Optional"
								className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
							/>
						</label>
						<div className="grid gap-3 sm:grid-cols-2 sm:items-end">
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Sort order</span>
								<input
									name="sortOrder"
									type="number"
									min={0}
									step={1}
									defaultValue={editingItem?.sortOrder ?? 0}
									className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
								/>
							</label>
							<label className="flex items-center gap-2 px-1 py-2 text-sm text-gray-700">
								<input
									name="isActive"
									type="checkbox"
									defaultChecked={editingItem?.isActive ?? true}
								/>
								Active
							</label>
						</div>
						<button
							type="submit"
							className="w-full rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-medium text-white hover:bg-black"
						>
							{editingItem ? "Save changes" : "Add item"}
						</button>
					</form>
				</section>

				<section className="rounded-xl border border-[#E5E7EB] bg-white">
					<div className="flex flex-col gap-2 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
						<div>
							<h2 className="text-base font-semibold text-[#111111]">Menu Items</h2>
							<p className="text-xs text-gray-500">{items.length} items</p>
						</div>
						{editingItem ? (
							<p className="text-xs text-gray-500">Editing: {editingItem.name}</p>
						) : null}
					</div>
					{items.length === 0 ? (
						<div className="px-6 py-14 text-center text-sm text-gray-500">
							No menu items yet. Add one using the form.
						</div>
					) : (
						<div className="overflow-x-auto">
							<table className="min-w-full text-sm">
								<thead className="bg-[#FAFAFA] text-left text-xs text-gray-500">
									<tr>
										<th className="px-4 py-3 font-medium">Item</th>
										<th className="px-4 py-3 font-medium">SKU</th>
										<th className="px-4 py-3 font-medium">Category</th>
										<th className="px-4 py-3 font-medium">Price</th>
										<th className="px-4 py-3 font-medium">Order</th>
										<th className="px-4 py-3 font-medium">Status</th>
										<th className="px-4 py-3 font-medium">Actions</th>
									</tr>
								</thead>
								<tbody>
									{items.map((item) => (
										<tr key={item.id} className="border-t border-[#F3F4F6]">
											<td className="px-4 py-3">
												<p className="font-medium text-[#111111]">{item.name}</p>
												{item.description ? (
													<p className="mt-0.5 line-clamp-1 text-xs text-gray-500">
														{item.description}
													</p>
												) : null}
											</td>
											<td className="px-4 py-3 text-gray-600">{item.sku ?? "-"}</td>
											<td className="px-4 py-3 text-gray-600">
												{item.categoryName ?? "Uncategorized"}
											</td>
											<td className="px-4 py-3 font-medium text-[#111111]">
												{formatRupiah(item.price)}
											</td>
											<td className="px-4 py-3 text-gray-600">{item.sortOrder}</td>
											<td className="px-4 py-3">
												<span
													className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
														item.isActive
															? "bg-emerald-50 text-emerald-700"
															: "bg-gray-100 text-gray-500"
													}`}
												>
													{item.isActive ? "Active" : "Inactive"}
												</span>
											</td>
											<td className="px-4 py-3">
												<div className="flex items-center gap-2">
													<Link
														href={`${BASE_PATH}?edit=${item.id}`}
														className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
													>
														Edit
													</Link>
													<form action={deleteMenuItem}>
														<input type="hidden" name="id" value={item.id} />
														<button
															type="submit"
															className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
														>
															Delete
														</button>
													</form>
												</div>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</section>
			</div>
		</>
	);
}

export default function MenuItemsPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div>
				<p className="text-xs font-medium uppercase tracking-wider text-gray-500">Menu</p>
				<h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111111]">Items</h1>
				<p className="mt-1 text-sm text-gray-500">
					Manage the items available on your menu.
				</p>
			</div>
			<Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-gray-100" />}>
				<MenuItemsContent searchParams={searchParams} />
			</Suspense>
		</div>
	);
}
