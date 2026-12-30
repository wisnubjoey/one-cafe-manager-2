import { desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { menuItems } from "@/db/schema/menu";
import {
	posOrderHistory,
	posOrderHistoryItems,
} from "@/db/schema/order-history";

export type PosOrderItemRow = {
	id: number;
	orderId: string;
	title: string;
	quantity: number;
	price: number;
	orderedAt: Date;
};

export type UnsyncedPosMenuItem = {
	key: string;
	title: string;
	latestPrice: number;
	orderCount: number;
	totalQuantity: number;
	lastOrderedAt: string;
};

export function cleanMenuTitle(title: string): string {
	return title.trim().replace(/\s+/g, " ");
}

export function normalizeMenuTitle(title: string): string {
	return cleanMenuTitle(title).toLowerCase();
}

/**
 * Pure detector comparing POS order item rows (ordered newest-first)
 * against existing menu item names (deletedAt IS NULL).
 */
export function findUnsyncedPosMenuItems(
	posRows: PosOrderItemRow[],
	existingMenuNames: Iterable<string>,
): UnsyncedPosMenuItem[] {
	const existingKeys = new Set<string>();
	for (const name of existingMenuNames) {
		const key = normalizeMenuTitle(name);
		if (key) existingKeys.add(key);
	}

	type Accumulator = {
		key: string;
		title: string;
		latestPrice: number;
		orderIds: Set<string>;
		totalQuantity: number;
		lastOrderedAt: Date;
	};

	const grouped = new Map<string, Accumulator>();

	for (const row of posRows) {
		const cleaned = cleanMenuTitle(row.title);
		const key = cleaned.toLowerCase();
		if (!key || existingKeys.has(key)) continue;

		const safeQuantity = Math.max(0, Math.trunc(row.quantity));
		const safePrice = Math.max(0, Math.trunc(row.price));

		const existing = grouped.get(key);
		if (!existing) {
			grouped.set(key, {
				key,
				title: cleaned,
				latestPrice: safePrice,
				orderIds: new Set([row.orderId]),
				totalQuantity: safeQuantity,
				lastOrderedAt: row.orderedAt,
			});
			continue;
		}

		if (row.orderedAt.getTime() > existing.lastOrderedAt.getTime()) {
			existing.lastOrderedAt = row.orderedAt;
			existing.title = cleaned;
		}

		if (existing.latestPrice === 0 && safePrice > 0) {
			existing.latestPrice = safePrice;
		}

		existing.orderIds.add(row.orderId);
		existing.totalQuantity += safeQuantity;
	}

	return Array.from(grouped.values())
		.map((entry) => ({
			key: entry.key,
			title: entry.title,
			latestPrice: entry.latestPrice,
			orderCount: entry.orderIds.size,
			totalQuantity: entry.totalQuantity,
			lastOrderedAt: entry.lastOrderedAt.toISOString(),
		}))
		.sort((a, b) => {
			const timeDiff =
				new Date(b.lastOrderedAt).getTime() -
				new Date(a.lastOrderedAt).getTime();
			if (timeDiff !== 0) return timeDiff;
			return a.title.localeCompare(b.title, "id-ID");
		});
}

export async function getUnsyncedPosMenuItems(): Promise<UnsyncedPosMenuItem[]> {
	const [posRows, existingItems] = await Promise.all([
		db
			.select({
				id: posOrderHistoryItems.id,
				orderId: posOrderHistoryItems.orderId,
				title: posOrderHistoryItems.title,
				quantity: posOrderHistoryItems.quantity,
				price: posOrderHistoryItems.price,
				orderedAt: posOrderHistory.orderedAt,
			})
			.from(posOrderHistoryItems)
			.innerJoin(
				posOrderHistory,
				eq(posOrderHistoryItems.orderId, posOrderHistory.orderId),
			)
			.where(eq(posOrderHistory.isSimulated, false))
			.orderBy(desc(posOrderHistory.orderedAt), desc(posOrderHistoryItems.id)),
		db
			.select({ name: menuItems.name })
			.from(menuItems)
			.where(isNull(menuItems.deletedAt)),
	]);

	return findUnsyncedPosMenuItems(
		posRows,
		existingItems.map((item) => item.name),
	);
}

export async function syncSinglePosMenuItem(
	normalizedKey: string,
): Promise<
	| { synced: true; itemName: string; price: number }
	| { synced: false; alreadySynced: true }
> {
	const key = normalizeMenuTitle(normalizedKey);
	if (!key) {
		throw new Error("Item menu POS tidak valid.");
	}

	const unsynced = await getUnsyncedPosMenuItems();
	const target = unsynced.find((item) => item.key === key);
	if (!target) {
		return { synced: false, alreadySynced: true };
	}

	const price = Math.max(0, Math.trunc(target.latestPrice));
	await db.insert(menuItems).values({
		menuId: null,
		sku: null,
		name: target.title,
		description: null,
		price,
		sortOrder: 0,
		isActive: true,
	});

	return {
		synced: true,
		itemName: target.title,
		price,
	};
}

export async function syncAllPosMenuItems(): Promise<{ syncedCount: number }> {
	const unsynced = await getUnsyncedPosMenuItems();
	if (unsynced.length === 0) {
		return { syncedCount: 0 };
	}

	await db.transaction(async (tx) => {
		await tx.insert(menuItems).values(
			unsynced.map((item) => ({
				menuId: null,
				sku: null,
				name: item.title,
				description: null,
				price: Math.max(0, Math.trunc(item.latestPrice)),
				sortOrder: 0,
				isActive: true,
			})),
		);
	});

	return { syncedCount: unsynced.length };
}
