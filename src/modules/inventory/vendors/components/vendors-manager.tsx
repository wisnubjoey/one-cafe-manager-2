"use client";

import { useMemo, useState, useTransition } from "react";
import { deleteVendorAction, saveVendorAction } from "../actions";
import type { InventoryVendorDTO, VendorFormValues } from "../types";

type Props = {
	initialVendors: InventoryVendorDTO[];
};

function emptyForm(): VendorFormValues {
	return { name: "", contactPerson: "", phone: "", notes: "", isActive: true };
}

export function VendorsManager({ initialVendors }: Props) {
	const [vendors, setVendors] = useState(initialVendors);
	const [query, setQuery] = useState("");
	const [status, setStatus] = useState("all");
	const [form, setForm] = useState<VendorFormValues>(emptyForm());
	const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
	const [isPending, startTransition] = useTransition();

	const filtered = useMemo(() => {
		const q = query.trim().toLowerCase();
		return vendors.filter((vendor) => {
			if (status === "active" && !vendor.isActive) return false;
			if (status === "inactive" && vendor.isActive) return false;
			if (!q) return true;
			return [vendor.name, vendor.contactPerson ?? "", vendor.phone ?? ""].some((value) =>
				value.toLowerCase().includes(q),
			);
		});
	}, [vendors, query, status]);

	function startEdit(vendor: InventoryVendorDTO) {
		setForm({
			id: vendor.id,
			name: vendor.name,
			contactPerson: vendor.contactPerson ?? "",
			phone: vendor.phone ?? "",
			notes: vendor.notes ?? "",
			isActive: vendor.isActive,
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
			const res = await saveVendorAction(form);
			if (!res.success) {
				setFeedback({ type: "error", message: res.error });
				return;
			}
			setVendors((prev) => {
				const next = {
					...form,
					id: res.data.id,
					restockCount: 0,
					createdAt: new Date().toISOString(),
					updatedAt: new Date().toISOString(),
				};
				const index = prev.findIndex((item) => item.id === res.data.id);
				if (index === -1) return [...prev, next].sort((a, b) => a.name.localeCompare(b.name));
				const copy = [...prev];
				copy[index] = { ...next, restockCount: prev[index].restockCount };
				return copy.sort((a, b) => a.name.localeCompare(b.name));
			});
			setFeedback({ type: "success", message: form.id ? "Vendor updated." : "Vendor added." });
			resetForm();
		});
	}

	function remove(vendor: InventoryVendorDTO) {
		if (!confirm(`Delete vendor "${vendor.name}"?`)) return;
		startTransition(async () => {
			const res = await deleteVendorAction(vendor.id);
			if (!res.success) {
				setFeedback({ type: "error", message: res.error });
				return;
			}
			setVendors((prev) => prev.filter((item) => item.id !== vendor.id));
			if (form.id === vendor.id) resetForm();
			setFeedback({ type: "success", message: "Vendor deleted." });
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
							<h2 className="text-base font-semibold text-[#111111]">{form.id ? "Edit Vendor" : "Add Vendor"}</h2>
							<p className="mt-1 text-xs text-gray-500">Vendors are selectable when recording restock.</p>
						</div>
						{form.id ? (
							<button type="button" onClick={resetForm} className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
						) : null}
					</div>
					<form onSubmit={submit} className="space-y-4">
						<label className="block space-y-1">
							<span className="text-xs font-medium text-gray-700">Name</span>
							<input value={form.name} onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]" placeholder="PT Fresh Supply" required />
						</label>
						<div className="grid gap-3 sm:grid-cols-2">
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Contact person</span>
								<input value={form.contactPerson} onChange={(e) => setForm((prev) => ({ ...prev, contactPerson: e.target.value }))} className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]" placeholder="Optional" />
							</label>
							<label className="block space-y-1">
								<span className="text-xs font-medium text-gray-700">Phone</span>
								<input value={form.phone} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]" placeholder="Optional" />
							</label>
						</div>
						<label className="block space-y-1">
							<span className="text-xs font-medium text-gray-700">Notes (optional)</span>
							<textarea value={form.notes} onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))} rows={3} className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]" />
						</label>
						<label className="flex items-center gap-2 text-sm text-gray-700">
							<input type="checkbox" checked={form.isActive} onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))} />
							Active
						</label>
						<button type="submit" disabled={isPending} className="w-full rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-medium text-white hover:bg-black disabled:opacity-50">
							{isPending ? "Saving..." : form.id ? "Save changes" : "Add vendor"}
						</button>
					</form>
				</section>

				<section className="rounded-xl border border-[#E5E7EB] bg-white">
					<div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
						<div>
							<h2 className="text-base font-semibold text-[#111111]">Vendors</h2>
							<p className="text-xs text-gray-500">{vendors.length} vendors</p>
						</div>
						<div className="flex flex-wrap gap-2">
							<select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm">
								<option value="all">All status</option>
								<option value="active">Active</option>
								<option value="inactive">Inactive</option>
							</select>
							<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search vendor..." className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111] sm:w-52" />
						</div>
					</div>
					<div className="overflow-x-auto">
						<table className="min-w-full text-sm">
							<thead className="bg-[#FAFAFA] text-left text-xs text-gray-500">
								<tr>
									<th className="px-4 py-3 font-medium">Vendor</th>
									<th className="px-4 py-3 font-medium">Contact</th>
									<th className="px-4 py-3 font-medium">Restocks</th>
									<th className="px-4 py-3 font-medium">Status</th>
									<th className="px-4 py-3 font-medium">Actions</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[#F0F0F0]">
								{filtered.map((vendor) => (
									<tr key={vendor.id}>
										<td className="px-4 py-3">
											<div className="font-medium text-[#111111]">{vendor.name}</div>
											{vendor.notes ? <div className="text-[11px] text-gray-500">{vendor.notes}</div> : null}
										</td>
										<td className="px-4 py-3 text-gray-700">
											<div>{vendor.contactPerson || "-"}</div>
											<div className="text-[11px] text-gray-500">{vendor.phone || "-"}</div>
										</td>
										<td className="px-4 py-3 text-gray-700">{vendor.restockCount}</td>
										<td className="px-4 py-3">
											<span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${vendor.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-gray-200 bg-gray-50 text-gray-600"}`}>
												{vendor.isActive ? "Active" : "Inactive"}
											</span>
										</td>
										<td className="px-4 py-3">
											<div className="flex gap-2">
												<button type="button" onClick={() => startEdit(vendor)} className="rounded-md border border-[#E5E7EB] px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">Edit</button>
												<button type="button" onClick={() => remove(vendor)} disabled={vendor.restockCount > 0} title={vendor.restockCount > 0 ? "Deactivate this vendor instead" : "Delete vendor"} className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40">Delete</button>
											</div>
										</td>
									</tr>
								))}
								{filtered.length === 0 ? (
									<tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-gray-400">No vendors yet.</td></tr>
								) : null}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		</div>
	);
}
