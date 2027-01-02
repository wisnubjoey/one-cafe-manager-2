"use client";

import Link from "next/link";
import { LogoIcon } from "@/components/dashboard/logo";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	SidebarMenuButton,
} from "@/components/ui/sidebar";
import { NavGroup } from "@/components/dashboard/nav-group";
import { navGroups } from "@/components/dashboard/app-shared";
import { ThemeToggle } from "@/components/dashboard/theme-toggle";

export function AppSidebar({ pathname }: { pathname?: string }) {
	return (
		<Sidebar collapsible="icon" variant="floating">
			<SidebarHeader className="h-14 justify-center">
				<SidebarMenuButton asChild>
					<Link href="/Dashboard">
						<LogoIcon />
						<span className="font-medium">One Cafe</span>
					</Link>
				</SidebarMenuButton>
			</SidebarHeader>
			<SidebarContent>
				{navGroups.map((group, index) => (
					<NavGroup
						key={`sidebar-group-${index}`}
						{...group}
						pathname={pathname}
					/>
				))}
			</SidebarContent>
			<SidebarFooter>
				<ThemeToggle />
			</SidebarFooter>
		</Sidebar>
	);
}
