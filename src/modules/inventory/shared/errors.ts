export type InventoryErrorCode =
	| "VALIDATION"
	| "NOT_FOUND"
	| "CONFLICT"
	| "INSUFFICIENT_STOCK"
	| "IMMUTABLE";

export class InventoryError extends Error {
	readonly code: InventoryErrorCode;

	constructor(code: InventoryErrorCode, message: string) {
		super(message);
		this.name = "InventoryError";
		this.code = code;
	}
}

export function isInventoryError(error: unknown): error is InventoryError {
	return error instanceof InventoryError;
}
