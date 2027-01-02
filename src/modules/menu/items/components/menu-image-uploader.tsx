"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { useUploadThing } from "@/lib/uploadthing";
import { cn } from "@/lib/utils";

export function MenuImageUploader({
	imageUrl,
	onChange,
	onUploadingChange,
	disabled = false,
	alt = "Preview gambar menu",
}: {
	imageUrl: string;
	onChange: (next: { imageUrl: string; imageKey: string }) => void;
	onUploadingChange?: (uploading: boolean) => void;
	disabled?: boolean;
	alt?: string;
}) {
	const fileInputRef = useRef<HTMLInputElement>(null);
	const [isDragging, setIsDragging] = useState(false);
	const [progress, setProgress] = useState(0);
	const [uploadError, setUploadError] = useState<string | null>(null);

	const { startUpload, isUploading } = useUploadThing("imageUploader", {
		onUploadProgress: (pct) => {
			setProgress(pct);
		},
		onClientUploadComplete: (res) => {
			onUploadingChange?.(false);
			setProgress(0);
			const uploaded = res?.[0];
			const url = uploaded?.ufsUrl || uploaded?.url || "";
			const key = uploaded?.key || "";
			if (!url) {
				setUploadError("Upload selesai tetapi URL gambar tidak ditemukan.");
				return;
			}
			setUploadError(null);
			onChange({ imageUrl: url, imageKey: key });
		},
		onUploadError: (error) => {
			onUploadingChange?.(false);
			setProgress(0);
			setUploadError(
				error.message || "Gagal mengunggah gambar. Silakan coba lagi.",
			);
		},
	});

	async function handleFiles(files: FileList | null) {
		const file = files?.[0];
		if (!file || isUploading || disabled) return;

		if (!file.type.startsWith("image/")) {
			setUploadError("Pilih file gambar (JPG, PNG, WEBP, dll.).");
			return;
		}

		setUploadError(null);
		setProgress(0);
		onUploadingChange?.(true);

		try {
			await startUpload([file]);
		} catch {
			onUploadingChange?.(false);
			setProgress(0);
		} finally {
			if (fileInputRef.current) {
				fileInputRef.current.value = "";
			}
		}
	}

	return (
		<div className="space-y-3">
			<input
				ref={fileInputRef}
				type="file"
				accept="image/*"
				disabled={isUploading || disabled}
				onChange={(event) => void handleFiles(event.target.files)}
				className="hidden"
			/>

			{imageUrl ? (
				<div className="space-y-3">
					<div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#FAFAFA]">
						<Image
							src={imageUrl}
							alt={alt}
							fill
							sizes="(max-width: 1024px) 100vw, 360px"
							className="object-cover"
						/>
						{isUploading ? (
							<div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55 text-white">
								<Loader2 className="h-6 w-6 animate-spin" />
								<span className="text-xs font-medium">
									Mengunggah {progress}%
								</span>
							</div>
						) : null}
					</div>

					<div className="flex items-center gap-2">
						<button
							type="button"
							disabled={isUploading || disabled}
							onClick={() => fileInputRef.current?.click()}
							className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
						>
							<RefreshCw className="h-3.5 w-3.5" />
							<span>Ganti Gambar</span>
						</button>
						<button
							type="button"
							disabled={isUploading || disabled}
							onClick={() => {
								setUploadError(null);
								onChange({ imageUrl: "", imageKey: "" });
							}}
							className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
						>
							<Trash2 className="h-3.5 w-3.5" />
							<span>Hapus</span>
						</button>
					</div>
				</div>
			) : (
				<button
					type="button"
					disabled={isUploading || disabled}
					onClick={() => fileInputRef.current?.click()}
					onDragOver={(event) => {
						event.preventDefault();
						if (!isUploading && !disabled) setIsDragging(true);
					}}
					onDragLeave={() => setIsDragging(false)}
					onDrop={(event) => {
						event.preventDefault();
						setIsDragging(false);
						void handleFiles(event.dataTransfer.files);
					}}
					className={cn(
						"flex aspect-[4/3] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 text-center transition disabled:cursor-not-allowed disabled:opacity-60",
						isDragging
							? "border-[#111111] bg-gray-100"
							: "border-[#D1D5DB] bg-[#FAFAFA] hover:border-[#111111] hover:bg-gray-50",
					)}
				>
					{isUploading ? (
						<>
							<Loader2 className="h-6 w-6 animate-spin text-[#111111]" />
							<p className="text-xs font-medium text-[#111111]">
								Mengunggah gambar... {progress}%
							</p>
							<div className="h-1.5 w-36 overflow-hidden rounded-full bg-gray-200">
								<div
									className="h-full bg-[#111111] transition-all"
									style={{ width: `${progress}%` }}
								/>
							</div>
						</>
					) : (
						<>
							<div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-gray-600">
								<ImagePlus className="h-5 w-5" />
							</div>
							<div className="space-y-0.5">
								<p className="text-xs font-medium text-[#111111]">
									Klik atau seret gambar ke sini
								</p>
								<p className="text-[11px] text-gray-500">
									PNG, JPG, WEBP (maks. 64MB)
								</p>
							</div>
						</>
					)}
				</button>
			)}

			{uploadError ? (
				<p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
					{uploadError}
				</p>
			) : null}
		</div>
	);
}
