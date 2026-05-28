export function ComingSoonCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50/40 p-5">
      <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-400 mb-2">
        Coming soon
      </div>
      <div className="text-base font-semibold text-neutral-700">{title}</div>
      <p className="text-sm text-neutral-500 mt-1 leading-relaxed">{description}</p>
    </div>
  );
}
