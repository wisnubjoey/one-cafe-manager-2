export type MenuCategoryListItem = {
	id: number;
	name: string;
	slug: string;
	description: string | null;
	sortOrder: number;
	isActive: boolean;
	itemCount: number;
};

export type MenuCategoryInput = {
	name: string;
	description: string;
	sortOrder: string | number;
	isActive: boolean;
};

export type ParsedMenuCategoryInput = {
	name: string;
	slug: string;
	description: string | null;
	sortOrder: number;
	isActive: boolean;
};

export type CategoryMutationResult =
	| { ok: true; message: string }
	| { ok: false; error: string };
