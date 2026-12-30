import type { Metadata } from "next";
import { MenuPlaceholder } from "@/modules/menu/components/menu-placeholder";

export const metadata: Metadata = {
	title: "Menu Add-ons",
	description: "Manage optional add-ons for your menu",
};

export default function MenuAddOnsPage() {
	return (
		<MenuPlaceholder
			title="Add-ons"
			description="Manage optional add-ons for your menu."
			emptyTitle="No menu add-ons yet."
			emptyDescription="Menu add-ons will appear here once this section is connected to your menu data."
		/>
	);
}
