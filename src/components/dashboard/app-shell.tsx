"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppHeader } from "@/components/dashboard/app-header";
import { AppSidebar } from "@/components/dashboard/app-sidebar";

function PathnameAppSidebar({ pathname }: { pathname?: string }) {
	const currentPathname = usePathname();
	return <AppSidebar pathname={pathname ?? currentPathname} />;
}

function PathnameAppHeader({ pathname }: { pathname?: string }) {
	const currentPathname = usePathname();
	return <AppHeader pathname={pathname ?? currentPathname} />;
}

export function AppShell({
	children,
	pathname,
}: {
	children: React.ReactNode;
	pathname?: string;
}) {
	return (
		<SidebarProvider>
			<Suspense fallback={<AppSidebar pathname={pathname} />}>
				<PathnameAppSidebar pathname={pathname} />
			</Suspense>
			<SidebarInset className="p-4 md:p-6">
				<Suspense fallback={<AppHeader pathname={pathname} />}>
					<PathnameAppHeader pathname={pathname} />
				</Suspense>
				<div className="flex flex-1 flex-col gap-4">{children}</div>
			</SidebarInset>
		</SidebarProvider>
	);
}
