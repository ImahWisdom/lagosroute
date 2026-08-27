interface Props {
  status: "checking" | "connected" | "unreachable";
  error?: string;
  onRetry: () => void;
}

export function StatusBanner({ status, error, onRetry }: Props) {
  if (status === "connected") return null;

  return (
    <div
      className={`flex items-center justify-between gap-4 border px-4 py-3 text-sm font-[var(--font-mono)] ${
        status === "checking"
          ? "border-[var(--color-border)] bg-[var(--color-panel)] text-[var(--color-muted)]"
          : "border-[var(--color-high)]/40 bg-[var(--color-high)]/10 text-[var(--color-high)]"
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`h-2 w-2 rounded-full ${
            status === "checking" ? "bg-[var(--color-muted)] animate-pulse" : "bg-[var(--color-high)]"
          }`}
        />
        {status === "checking" ? (
          <span>Checking connection to CognoDB…</span>
        ) : (
          <span>
            Database unreachable{error ? ` — ${error}` : ""}. Check COGNODB_URI / credentials in the
            backend .env file.
          </span>
        )}
      </div>
      {status === "unreachable" && (
        <button
          onClick={onRetry}
          className="shrink-0 rounded border border-[var(--color-high)]/50 px-3 py-1 text-xs uppercase tracking-wide hover:bg-[var(--color-high)]/20"
        >
          Retry
        </button>
      )}
    </div>
  );
}
