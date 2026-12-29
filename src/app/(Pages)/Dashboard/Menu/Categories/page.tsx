import type { Metadata } from "next";
import { MenuPlaceholder } from "@/modules/menu/components/menu-placeholder";

export const metadata: Metadata = {
	title: "Menu Categories",
	description: "Organize menu items into categories",
};

export default function MenuCategoriesPage() {
	return (
		<MenuPlaceholder
			title="Categories"
			description="Organize menu items into categories."
			emptyTitle="No menu categories yet."
			emptyDescription="Menu categories will appear here once this section is connected to your menu data."
		/>
	);
}
