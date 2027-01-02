import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
	SidebarGroup,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import {
	isNavPathActive,
	type SidebarNavGroup,
} from "@/components/dashboard/app-shared";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";

function isInternalPath(path?: string) {
	return Boolean(path?.startsWith("/"));
}

export function NavGroup({
	label,
	items,
	pathname,
}: SidebarNavGroup & { pathname?: string }) {
	return (
		<SidebarGroup>
			{label && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
			<SidebarMenu>
				{items.map((item) => (
					<Collapsible
						asChild
						className="group/collapsible"
						defaultOpen={
							isNavPathActive(item.path, pathname) ||
							item.subItems?.some((subItem) =>
								isNavPathActive(subItem.path, pathname),
							)
						}
						key={item.title}
					>
						<SidebarMenuItem>
							{item.subItems?.length ? (
								<>
									<CollapsibleTrigger asChild>
										<SidebarMenuButton
											isActive={isNavPathActive(item.path, pathname)}
										>
											{item.icon}
											<span>{item.title}</span>
											<ChevronRightIcon className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
										</SidebarMenuButton>
									</CollapsibleTrigger>
									<CollapsibleContent>
										<SidebarMenuSub>
											{item.subItems?.map((subItem) => (
												<SidebarMenuSubItem key={subItem.title}>
													<SidebarMenuSubButton
														asChild
														isActive={isNavPathActive(subItem.path, pathname)}
													>
														{isInternalPath(subItem.path) ? (
															<Link href={subItem.path ?? "#"}>
																{subItem.icon}
																<span>{subItem.title}</span>
															</Link>
														) : (
															<a href={subItem.path ?? "#"}>
																{subItem.icon}
																<span>{subItem.title}</span>
															</a>
														)}
													</SidebarMenuSubButton>
												</SidebarMenuSubItem>
											))}
										</SidebarMenuSub>
									</CollapsibleContent>
								</>
							) : (
								<SidebarMenuButton
									asChild
									isActive={isNavPathActive(item.path, pathname)}
								>
									{isInternalPath(item.path) ? (
										<Link href={item.path ?? "#"}>
											{item.icon}
											<span>{item.title}</span>
										</Link>
									) : (
										<a href={item.path ?? "#"}>
											{item.icon}
											<span>{item.title}</span>
										</a>
									)}
								</SidebarMenuButton>
							)}
						</SidebarMenuItem>
					</Collapsible>
				))}
			</SidebarMenu>
		</SidebarGroup>
	);
}
