import { redirect } from "next/navigation";

export const instant = false;

export default async function InventoryLedgerRedirect({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const params = await searchParams;
	const qs = new URLSearchParams();
	qs.set("tab", "history");
	for (const key of ["ingredientId", "type", "page", "startDate", "endDate"] as const) {
		const value = params[key];
		if (typeof value === "string" && value) qs.set(key, value);
	}
	redirect(`/Dashboard/Inventory?${qs.toString()}`);
}
