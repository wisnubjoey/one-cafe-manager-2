"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@/components/ui/sidebar";

const emptySubscribe = () => () => {};

export function ThemeToggle() {
	const { resolvedTheme, setTheme } = useTheme();
	const mounted = useSyncExternalStore(
		emptySubscribe,
		() => true,
		() => false,
	);
	const isDark = mounted && resolvedTheme === "dark";
	const isReady = mounted && (resolvedTheme === "light" || resolvedTheme === "dark");
	const label = !isReady
		? "Ganti tema"
		: isDark
			? "Mode terang"
			: "Mode gelap";

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<SidebarMenuButton
					type="button"
					size="sm"
					tooltip={label}
					aria-label={label}
					disabled={!isReady}
					className="text-muted-foreground"
					onClick={() => setTheme(isDark ? "light" : "dark")}
				>
					{isDark ? <SunIcon /> : <MoonIcon />}
					<span>{label}</span>
				</SidebarMenuButton>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
