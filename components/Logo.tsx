export function Logo({ withTagline = true }: { withTagline?: boolean }) {
  return (
    <div className="flex flex-col">
      <span className="text-xl font-semibold tracking-tight text-neutral-900">ComPrice</span>
      {withTagline ? (
        <span className="text-[11px] text-neutral-500 leading-tight">
          Don&apos;t compromise with your data. ComPrice it.
        </span>
      ) : null}
    </div>
  );
}
