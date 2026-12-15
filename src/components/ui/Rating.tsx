import { Icon } from "./Icon";

export function Rating({ value, count, className = "" }: { value: number; count?: number; className?: string }) {
  if (count === 0 || !value) return <span className={`inline-flex items-center gap-1 text-sm font-semibold text-forest ${className}`}>New on LocalMiles</span>;
  return (
    <span className={`inline-flex items-center gap-1 text-sm ${className}`}>
      <Icon name="star" className="h-4 w-4 fill-clay stroke-clay" />
      <span className="font-semibold">{value.toFixed(1)}</span>
      {count !== undefined && <span className="text-ink-muted">({count.toLocaleString("en-IN")} reviews)</span>}
    </span>
  );
}
