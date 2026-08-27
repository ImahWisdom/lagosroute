const COLORS: Record<string, string> = {
  low: "var(--color-low)",
  medium: "var(--color-medium)",
  high: "var(--color-high)",
};

export function CongestionBadge({ level }: { level: string }) {
  const color = COLORS[level] ?? "var(--color-muted)";
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-[var(--font-mono)] uppercase tracking-wide"
      style={{ borderColor: `${color}55`, color, backgroundColor: `${color}15` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      {level}
    </span>
  );
}
