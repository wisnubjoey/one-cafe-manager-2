"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, CheckCheck, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import type { UnsyncedPosMenuItem } from "../pos-sync";

function formatRupiah(value: number): string {
	return `Rp ${new Intl.NumberFormat("id-ID").format(value)}`;
}

function formatDateTimeWita(iso: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return "-";
	return `${new Intl.DateTimeFormat("id-ID", {
		dateStyle: "medium",
		timeStyle: "short",
		timeZone: "Asia/Makassar",
	}).format(date)} WITA`;
}

function SubmitButton({
	idleLabel,
	pendingLabel,
	className,
	icon,
}: {
	idleLabel: string;
	pendingLabel: string;
	className: string;
	icon?: "single" | "all";
}) {
	const { pending } = useFormStatus();
	return (
		<button
			type="submit"
			disabled={pending}
			className={className}
		>
			{icon === "all" ? (
				<CheckCheck className="h-3.5 w-3.5 shrink-0" />
			) : (
				<RefreshCw className={`h-3.5 w-3.5 shrink-0 ${pending ? "animate-spin" : ""}`} />
			)}
			<span>{pending ? pendingLabel : idleLabel}</span>
		</button>
	);
}

export function PosSyncWarning({
	items,
	syncSingleAction,
	syncAllAction,
	defaultExpanded = false,
}: {
	items: UnsyncedPosMenuItem[];
	syncSingleAction: (formData: FormData) => Promise<void>;
	syncAllAction: () => Promise<void>;
	defaultExpanded?: boolean;
}) {
	const [expanded, setExpanded] = useState(defaultExpanded);

	if (items.length === 0) return null;

	return (
		<section
			aria-label="Peringatan Sinkronisasi Menu POS"
			className="overflow-hidden rounded-xl border border-amber-300 bg-amber-50/70"
		>
			<div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex items-start gap-3">
					<div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-300 bg-amber-100 text-amber-800">
						<AlertTriangle className="h-4 w-4" />
					</div>
					<div>
						<div className="flex flex-wrap items-center gap-2">
							<h2 className="text-sm font-semibold text-amber-950">
								Peringatan Sinkronisasi Menu POS
							</h2>
							<span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
								{items.length} belum sinkron
							</span>
						</div>
						<p className="mt-1 text-xs text-amber-900/85">
							Menu berikut sudah tercatat pada transaksi POS tetapi belum ada di Dashboard Menu.
							Sinkronkan agar daftar menu tetap konsisten.
						</p>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2 sm:shrink-0">
					<button
						type="button"
						onClick={() => setExpanded((prev) => !prev)}
						className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-white/80 px-3 py-2 text-xs font-medium text-amber-950 transition hover:bg-white"
					>
						{expanded ? (
							<>
								<ChevronUp className="h-3.5 w-3.5" />
								<span>Sembunyikan</span>
							</>
						) : (
							<>
								<ChevronDown className="h-3.5 w-3.5" />
								<span>Lihat ({items.length})</span>
							</>
						)}
					</button>

					<form action={syncAllAction}>
						<SubmitButton
							idleLabel={`Sinkronkan Semua (${items.length})`}
							pendingLabel="Menyinkronkan..."
							icon="all"
							className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
						/>
					</form>
				</div>
			</div>

			{expanded ? (
				<div className="max-h-80 overflow-y-auto border-t border-amber-200/90 bg-white">
					<ul className="divide-y divide-[#F3F4F6]">
						{items.map((item) => (
							<li
								key={item.key}
								className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
							>
								<div className="min-w-0 space-y-1">
									<div className="flex flex-wrap items-center gap-2">
										<p className="text-sm font-semibold text-[#111111]">
											{item.title}
										</p>
										<span className="rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-2 py-0.5 font-mono text-xs font-medium text-[#111111]">
											{formatRupiah(item.latestPrice)}
										</span>
										{item.latestPrice === 0 ? (
											<span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
												Harga Rp 0 — atur via Edit
											</span>
										) : null}
									</div>
									<p className="text-xs text-gray-500" suppressHydrationWarning>
										{item.orderCount} order &middot; {item.totalQuantity}x terjual &middot; Terakhir{" "}
										{formatDateTimeWita(item.lastOrderedAt)}
									</p>
								</div>

								<form action={syncSingleAction} className="shrink-0">
									<input type="hidden" name="key" value={item.key} />
									<SubmitButton
										idleLabel="Sinkronkan"
										pendingLabel="Menyinkronkan..."
										icon="single"
										className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#111111] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] transition hover:bg-[#111111] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
									/>
								</form>
							</li>
						))}
					</ul>
				</div>
			) : null}
		</section>
	);
}
