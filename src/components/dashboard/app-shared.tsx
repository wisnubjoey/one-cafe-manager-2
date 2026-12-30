import type { ReactNode } from "react";
import { LayoutGridIcon, BarChart3Icon, ShoppingCartIcon, FileTextIcon, ScanBarcodeIcon, HistoryIcon, UsersIcon, MegaphoneIcon, SettingsIcon, CreditCardIcon, HelpCircleIcon, ActivityIcon, BoxesIcon, UtensilsCrossedIcon, MapIcon, SparklesIcon } from "lucide-react";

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
				path: "#/dashboard",
				icon: (
					<LayoutGridIcon
					/>
				),
			},
			{
				title: "Sales",
				path: "#/sales",
				icon: (
					<BarChart3Icon
					/>
				),
			},
		],
	},
	{
		label: "Store",
		items: [
			{
				title: "Orders",
				path: "#/orders",
				icon: (
					<ShoppingCartIcon
					/>
				),
				subItems: [
					{ title: "All orders", path: "#/orders/all" },
					{ title: "Unfulfilled", path: "#/orders/unfulfilled" },
					{ title: "Returns", path: "#/orders/returns" },
				],
			},
			{
				title: "Products",
				path: "#/products",
				icon: (
					<FileTextIcon
					/>
				),
				subItems: [
					{ title: "Catalog", path: "#/products/catalog" },
					{ title: "Inventory", path: "#/products/inventory" },
					{ title: "Collections", path: "#/products/collections" },
				],
			},
			{
				title: "Inventory",
				path: "/Dashboard/Inventory",
				icon: (
					<BoxesIcon
					/>
				),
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
			{
				title: "Menu",
				icon: (
					<UtensilsCrossedIcon
					/>
				),
				subItems: [
					{ title: "Items", path: "/Dashboard/Menu/Items" },
					{ title: "Categories", path: "/Dashboard/Menu/Categories" },
					{ title: "Add-ons", path: "/Dashboard/Menu/Add-Ons" },
				],
			},
			{
				title: "POS",
				path: "/Dashboard/POS",
				icon: (
					<ScanBarcodeIcon
					/>
				),
			},
			{
				title: "Floor Plan",
				path: "/Dashboard/Floor-Plan",
				icon: (
					<MapIcon
					/>
				),
			},
			{
				title: "Floor Plan 2",
				path: "/Dashboard/Floor-Plan-2",
				icon: (
					<SparklesIcon
					/>
				),
			},
			{
				title: "Order History",
				path: "/Dashboard/Order-History",
				icon: (
					<HistoryIcon
					/>
				),
			},
			{
				title: "Customers",
				path: "#/customers",
				icon: (
					<UsersIcon
					/>
				),
			},
			{
				title: "Marketing",
				path: "#/marketing",
				icon: (
					<MegaphoneIcon
					/>
				),
			},
		],
	},
	{
		label: "Administration",
		items: [
			{
				title: "Settings",
				path: "#/settings",
				icon: (
					<SettingsIcon
					/>
				),
			},
			{
				title: "Billing",
				path: "#/billing",
				icon: (
					<CreditCardIcon
					/>
				),
				subItems: [
					{ title: "Plan", path: "#/billing/plan" },
					{ title: "Invoices", path: "#/billing/invoices" },
					{ title: "Payment methods", path: "#/billing/payment-methods" },
				],
			},
		],
	},
];

export const footerNavLinks: SidebarNavItem[] = [
	{
		title: "Seller help",
		path: "#/seller-help",
		icon: (
			<HelpCircleIcon
			/>
		),
	},
	{
		title: "Platform status",
		path: "#/status",
		icon: (
			<ActivityIcon
			/>
		),
	},
];

export const navLinks: SidebarNavItem[] = [
	...navGroups.flatMap((group) =>
		group.items.flatMap((item) =>
			item.subItems?.length ? [item, ...item.subItems] : [item]
		)
	),
	...footerNavLinks,
];
