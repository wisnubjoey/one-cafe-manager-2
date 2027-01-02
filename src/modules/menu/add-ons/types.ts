export type MenuAddOnCardData = {
	id: number;
	name: string;
	sku: string | null;
	price: number;
	description: string | null;
	imageUrl: string | null;
	imageKey: string | null;
	sortOrder: number;
	isActive: boolean;
};

export type MenuAddOnStatusFilter = "all" | "active" | "inactive";

export type MenuAddOnFilterCriteria = {
	query: string;
	status: MenuAddOnStatusFilter;
};

export type MenuAddOnFormState = {
	error: string | null;
};

export type DeleteMenuAddOnResult =
	| { ok: true; message: string }
	| { ok: false; error: string };

export type ParsedMenuAddOnInput = {
	sku: string | null;
	name: string;
	description: string | null;
	imageUrl: string | null;
	imageKey: string | null;
	price: number;
	sortOrder: number;
	isActive: boolean;
};
