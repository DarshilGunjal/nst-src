export function PageSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-44 border border-[var(--border)] bg-[var(--surface)]" />
      <div className="h-16 border border-[var(--border)] bg-[var(--surface)]" />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="h-72 border border-[var(--border)] bg-[var(--surface)]" />
        <div className="h-72 border border-[var(--border)] bg-[var(--surface)]" />
        <div className="h-72 border border-[var(--border)] bg-[var(--surface)]" />
        <div className="h-72 border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    </div>
  );
}
