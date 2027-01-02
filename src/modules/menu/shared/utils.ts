/** Parses a positive integer ID from route params or form values; returns null if invalid. */
export function parsePositiveIntId(raw: string | undefined | null): number | null {
	if (typeof raw !== "string") return null;
	const trimmed = raw.trim();
	if (!/^\d+$/.test(trimmed)) return null;
	const parsed = Number(trimmed);
	return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

/** Validates whether a string is an HTTP or HTTPS URL. */
export function isValidHttpUrl(raw: string): boolean {
	try {
		const url = new URL(raw);
		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

/** Extracts a Postgres error code from an error or its nested cause chain. */
export function getDbErrorCode(error: unknown): string | undefined {
	if (typeof error !== "object" || error === null) return undefined;
	const maybe = error as { code?: unknown; cause?: unknown };
	if (typeof maybe.code === "string") return maybe.code;
	return getDbErrorCode(maybe.cause);
}

/** Collects lowercase database error message/detail/constraint strings for matching. */
export function getDbErrorDetail(error: unknown): string {
	if (typeof error !== "object" || error === null) return "";
	const maybe = error as {
		message?: unknown;
		detail?: unknown;
		constraint?: unknown;
		constraint_name?: unknown;
		cause?: unknown;
	};
	const parts = [
		typeof maybe.message === "string" ? maybe.message : "",
		typeof maybe.detail === "string" ? maybe.detail : "",
		typeof maybe.constraint === "string" ? maybe.constraint : "",
		typeof maybe.constraint_name === "string" ? maybe.constraint_name : "",
		getDbErrorDetail(maybe.cause),
	];
	return parts.filter(Boolean).join(" ").toLowerCase();
}

/** Formats integer rupiah values with dot thousand separators. */
export function formatRupiah(value: number): string {
	const sign = value < 0 ? "-" : "";
	const grouped = Math.abs(value)
		.toString()
		.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
	return `${sign}Rp ${grouped}`;
}
