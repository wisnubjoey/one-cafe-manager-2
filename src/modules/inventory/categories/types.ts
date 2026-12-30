export type InventoryCategoryDTO = {
	id: string;
	name: string;
	description: string | null;
	isActive: boolean;
	ingredientCount: number;
	createdAt: string;
	updatedAt: string;
};

export type CategoryFormValues = {
	id?: string;
	name: string;
	description: string;
	isActive: boolean;
};
