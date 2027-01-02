export type MenuItemCardData = {
	id: number;
	name: string;
	sku: string | null;
	price: number;
	description: string | null;
	imageUrl: string | null;
	imageKey: string | null;
	menuId: number | null;
	categoryName: string | null;
	sortOrder: number;
	isActive: boolean;
};

export type MenuCategoryOption = {
	id: number;
	name: string;
};

export type MenuItemStatusFilter = "all" | "active" | "inactive";

export type MenuItemFilterCriteria = {
	query: string;
	categoryId: string;
	status: MenuItemStatusFilter;
};

export type MenuItemFormState = {
	error: string | null;
};

export type DeleteMenuItemResult =
	| { ok: true; message: string }
	| { ok: false; error: string };

export type ParsedMenuItemInput = {
	menuId: number | null;
	sku: string | null;
	name: string;
	description: string | null;
	imageUrl: string | null;
	imageKey: string | null;
	price: number;
	sortOrder: number;
	isActive: boolean;
};
