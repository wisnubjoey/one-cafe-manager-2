"use client";

import { useMemo, useState, useTransition } from "react";
import { deleteCategoryAction, saveCategoryAction } from "../actions";
import type { CategoryFormValues, InventoryCategoryDTO } from "../types";

type Props = {
	initialCategories: InventoryCategoryDTO[];
};

function emptyForm(): CategoryFormValues {
	return { name: "", description: "", isActive: true };
}

export function CategoriesManager({ initialCategories }: Props) {
	const [categories, setCategories] = useState(initialCategories);
	const [query, setQuery] = useState("");
	const [form, setForm] = useState<CategoryFormValues>(emptyForm());
	const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
	const [isPending, startTransition] = useTransition();

	const filtered = useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return categories;
		return categories.filter((category) =>
			[category.name, category.description ?? ""].some((value) =>
				value.toLowerCase().includes(q),
			),
		);
	}, [categories, query]);

	function startEdit(category: InventoryCategoryDTO) {
		setForm({
			id: category.id,
			name: category.name,
			description: category.description ?? "",
			isActive: category.isActive,
		});
		setFeedback(null);
	}

	function resetForm() {
		setForm(emptyForm());
	}

	function submit(e: React.FormEvent) {
		e.preventDefault();
		setFeedback(null);
		startTransition(async () => {
			const res = await saveCategoryAction(form);
			if (!res.success) {
				setFeedback({ type: "error", message: res.error });
				return;
			}
			setCategories((prev) => {
				const next = { ...form, id: res.data.id, ingredientCount: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
				const index = prev.findIndex((item) => item.id === res.data.id);
				if (index === -1) return [...prev, next].sort((a, b) => a.name.localeCompare(b.name));
				const copy = [...prev];
				copy[index] = { ...next, ingredientCount: prev[index].ingredientCount };
				return copy.sort((a, b) => a.name.localeCompare(b.name));
			});
			setFeedback({ type: "success", message: form.id ? "Category updated." : "Category added." });
			resetForm();
		});
	}

	function remove(category: InventoryCategoryDTO) {
		if (!confirm(`Delete category "${category.name}"?`)) return;
		startTransition(async () => {
			const res = await deleteCategoryAction(category.id);
			if (!res.success) {
				setFeedback({ type: "error", message: res.error });
				return;
			}
			setCategories((prev) => prev.filter((item) => item.id !== category.id));
			if (form.id === category.id) resetForm();
			setFeedback({ type: "success", message: "Category deleted." });
		});
	}

	return (
		<div className="space-y-6">
			{feedback ? (
				<div className={`rounded-xl border px-4 py-3 text-sm ${feedback.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>
					{feedback.message}
				</div>
			) : null}

			<div className="grid gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
				<section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
					<div className="mb-4 flex items-center justify-between gap-3">
						<div>
							<h2 className="text-base font-semibold text-[#111111]">{form.id ? "Edit Category" : "Add Category"}</h2>
							<p className="mt-1 text-xs text-gray-500">Group ingredients for easier filtering and reporting.</p>
						</div>
						{form.id ? (
							<button type="button" onClick={resetForm} className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
								Cancel
							</button>
						) : null}
					</div>
					<form onSubmit={submit} className="space-y-4">
						<label className="block space-y-1">
							<span className="text-xs font-medium text-gray-700">Name</span>
							<input
								value={form.name}
								onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
								className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
								placeholder="Raw Material"
								required
							/>
						</label>
						<label className="block space-y-1">
							<span className="text-xs font-medium text-gray-700">Description (optional)</span>
							<textarea
								value={form.description}
								onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
								className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
								rows={3}
							/>
						</label>
						<label className="flex items-center gap-2 text-sm text-gray-700">
							<input
								type="checkbox"
								checked={form.isActive}
								onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
							/>
							Active
						</label>
						<button type="submit" disabled={isPending} className="w-full rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-medium text-white hover:bg-black disabled:opacity-50">
							{isPending ? "Saving..." : form.id ? "Save changes" : "Add category"}
						</button>
					</form>
				</section>

				<section className="rounded-xl border border-[#E5E7EB] bg-white">
					<div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
						<div>
							<h2 className="text-base font-semibold text-[#111111]">Categories</h2>
							<p className="text-xs text-gray-500">{categories.length} categories</p>
						</div>
						<input
							value={query}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Search category..."
							className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111] sm:w-56"
						/>
					</div>
					<div className="overflow-x-auto">
						<table className="min-w-full text-sm">
							<thead className="bg-[#FAFAFA] text-left text-xs text-gray-500">
								<tr>
									<th className="px-4 py-3 font-medium">Name</th>
									<th className="px-4 py-3 font-medium">Ingredients</th>
									<th className="px-4 py-3 font-medium">Status</th>
									<th className="px-4 py-3 font-medium">Actions</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[#F0F0F0]">
								{filtered.map((category) => (
									<tr key={category.id}>
										<td className="px-4 py-3">
											<div className="font-medium text-[#111111]">{category.name}</div>
											{category.description ? <div className="text-[11px] text-gray-500">{category.description}</div> : null}
										</td>
										<td className="px-4 py-3 text-gray-700">{category.ingredientCount}</td>
										<td className="px-4 py-3">
											<span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${category.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-gray-200 bg-gray-50 text-gray-600"}`}>
												{category.isActive ? "Active" : "Inactive"}
											</span>
										</td>
										<td className="px-4 py-3">
											<div className="flex gap-2">
												<button type="button" onClick={() => startEdit(category)} className="rounded-md border border-[#E5E7EB] px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">Edit</button>
												<button type="button" onClick={() => remove(category)} disabled={category.ingredientCount > 0} title={category.ingredientCount > 0 ? "Deactivate this category instead" : "Delete category"} className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40">Delete</button>
											</div>
										</td>
									</tr>
								))}
								{filtered.length === 0 ? (
									<tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-gray-400">No categories yet.</td></tr>
								) : null}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		</div>
	);
}
