"use client";

import { usePathname } from "next/navigation";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppHeader } from "@/components/dashboard/app-header";
import { AppSidebar } from "@/components/dashboard/app-sidebar";

export function AppShell({
	children,
	pathname,
}: {
	children: React.ReactNode;
	pathname?: string;
}) {
	const currentPathname = usePathname();
	const activePathname = pathname ?? currentPathname;

	return (
		<SidebarProvider>
			<AppSidebar pathname={activePathname} />
			<SidebarInset className="p-4 md:p-6">
				<AppHeader pathname={activePathname} />
				<div className="flex flex-1 flex-col gap-4">{children}</div>
			</SidebarInset>
		</SidebarProvider>
	);
}
