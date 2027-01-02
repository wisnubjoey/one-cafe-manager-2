import { UTApi } from "uploadthing/server";

/**
 * Deletes a file from UploadThing by its file key.
 * Errors are logged and swallowed so DB mutations remain authoritative.
 */
export async function deleteUploadThingFile(
	key: string | null | undefined,
): Promise<void> {
	const trimmed = key?.trim();
	if (!trimmed) return;

	try {
		const utapi = new UTApi();
		await utapi.deleteFiles(trimmed);
	} catch (error) {
		console.error("Failed to delete UploadThing file:", trimmed, error);
	}
}
