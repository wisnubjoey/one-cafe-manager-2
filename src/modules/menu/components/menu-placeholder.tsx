type MenuPlaceholderProps = {
	title: string;
	description: string;
	emptyTitle: string;
	emptyDescription: string;
};

export function MenuPlaceholder({
	title,
	description,
	emptyTitle,
	emptyDescription,
}: MenuPlaceholderProps) {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<div>
				<p className="text-xs font-medium uppercase tracking-wider text-gray-500">
					Menu
				</p>
				<h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111111]">
					{title}
				</h1>
				<p className="mt-1 text-sm text-gray-500">{description}</p>
			</div>
			<section
				aria-label={emptyTitle}
				className="rounded-xl border border-dashed border-[#D1D5DB] bg-white px-6 py-14 text-center"
			>
				<h2 className="text-base font-semibold text-[#111111]">{emptyTitle}</h2>
				<p className="mx-auto mt-1 max-w-md text-sm text-gray-500">
					{emptyDescription}
				</p>
			</section>
		</div>
	);
}
