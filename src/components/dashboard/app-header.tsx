"use client";

import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
import { AppBreadcrumbs } from "@/components/dashboard/app-breadcrumbs";
import { CustomSidebarTrigger } from "@/components/dashboard/custom-sidebar-trigger";
import { isNavPathActive, navLinks } from "@/components/dashboard/app-shared";
import { NavUser } from "@/components/dashboard/nav-user";

export function AppHeader({ pathname }: { pathname?: string }) {
	const activeItem = navLinks
		.filter((item) => isNavPathActive(item.path, pathname))
		.sort((a, b) => (b.path?.length ?? 0) - (a.path?.length ?? 0))[0];
	return (
		<header
			className={cn(
				"mb-6 flex items-center justify-between gap-2 px-4 md:px-2"
			)}
		>
			<div className="flex items-center gap-3">
				<CustomSidebarTrigger />
				<Separator
					className="mr-2 h-4 data-[orientation=vertical]:self-center"
					orientation="vertical"
				/>
				<AppBreadcrumbs page={activeItem} />
			</div>
			<div className="flex items-center gap-3">
				<NavUser />
			</div>
		</header>
	);
}
