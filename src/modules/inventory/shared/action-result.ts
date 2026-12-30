import { isInventoryError } from "./errors";

export type ActionResult<T> =
	| { success: true; data: T }
	| { success: false; error: string; code?: string };

export function ok<T>(data: T): ActionResult<T> {
	return { success: true, data };
}

export function fail<T = never>(error: unknown): ActionResult<T> {
	if (isInventoryError(error)) {
		return { success: false, error: error.message, code: error.code };
	}
	if (error instanceof Error) {
		return { success: false, error: error.message };
	}
	return { success: false, error: "An unknown error occurred" };
}
