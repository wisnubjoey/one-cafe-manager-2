export type InventoryVendorDTO = {
	id: string;
	name: string;
	contactPerson: string | null;
	phone: string | null;
	notes: string | null;
	isActive: boolean;
	restockCount: number;
	createdAt: string;
	updatedAt: string;
};

export type VendorFormValues = {
	id?: string;
	name: string;
	contactPerson: string;
	phone: string;
	notes: string;
	isActive: boolean;
};
