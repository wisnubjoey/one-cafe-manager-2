import type { ReactNode } from "react";
import { LayoutGridIcon, ScanBarcodeIcon, HistoryIcon, BoxesIcon, UtensilsCrossedIcon, SparklesIcon } from "lucide-react";

export type SidebarNavItem = {
	title: string;
	path?: string;
	icon?: ReactNode;
	subItems?: SidebarNavItem[];
};

export type SidebarNavGroup = {
	label: string;
	items: SidebarNavItem[];
};

export const navGroups: SidebarNavGroup[] = [
	{
		label: "Overview",
		items: [
			{
				title: "Dashboard",
				path: "/Dashboard",
				icon: <LayoutGridIcon />,
			},
		],
	},
	{
		label: "Operations",
		items: [
			{
				title: "POS",
				path: "/Dashboard/POS",
				icon: <ScanBarcodeIcon />,
			},
			{
				title: "Order History",
				path: "/Dashboard/Order-History",
				icon: <HistoryIcon />,
			},
			{
				title: "Floor Plan 2",
				path: "/Dashboard/Floor-Plan-2",
				icon: <SparklesIcon />,
			},
		],
	},
	{
		label: "Catalog & Stock",
		items: [
			{
				title: "Menu",
				icon: <UtensilsCrossedIcon />,
				subItems: [
					{ title: "Items", path: "/Dashboard/Menu/Items" },
					{ title: "Categories", path: "/Dashboard/Menu/Categories" },
					{ title: "Add-ons", path: "/Dashboard/Menu/Add-Ons" },
				],
			},
			{
				title: "Inventory",
				path: "/Dashboard/Inventory",
				icon: <BoxesIcon />,
				subItems: [
					{ title: "Current Stock", path: "/Dashboard/Inventory" },
					{ title: "Restock", path: "/Dashboard/Inventory/Stock-In" },
					{ title: "Prep Batch", path: "/Dashboard/Inventory/Prep" },
					{ title: "Waste & Loss", path: "/Dashboard/Inventory/Waste" },
					{ title: "Stock Count", path: "/Dashboard/Inventory/Stock-Opname" },
					{ title: "Ingredients", path: "/Dashboard/Inventory/Ingredients" },
					{ title: "Vendors", path: "/Dashboard/Inventory/Vendors" },
				],
			},
		],
	},
];

export const footerNavLinks: SidebarNavItem[] = [];

export const navLinks: SidebarNavItem[] = [
	...navGroups.flatMap((group) =>
		group.items.flatMap((item) =>
			item.subItems?.length ? [item, ...item.subItems] : [item]
		)
	),
	...footerNavLinks,
];

export function isNavPathActive(
	itemPath: string | undefined,
	pathname: string | undefined,
): boolean {
	if (!itemPath || !pathname) return false;
	if (itemPath === "/Dashboard") {
		return pathname === "/Dashboard";
	}
	return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}
