import { useState } from "react";
import { api, type Hub, type RouteOption, ApiError } from "../lib/api";
import { CongestionBadge } from "./CongestionBadge";

interface Props {
  hubs: Hub[];
  onPreviewPath: (hubIds: string[] | undefined) => void;
}

export function RouteFinder({ hubs, onPreviewPath }: Props) {
  const [fromId, setFromId] = useState(hubs[0]?.id ?? "");
  const [toId, setToId] = useState(hubs[1]?.id ?? "");
  const [avoidCongested, setAvoidCongested] = useState(false);
  const [routes, setRoutes] = useState<RouteOption[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = async () => {
    if (fromId === toId) {
      setError("Pick two different hubs to route between.");
      return;
    }
    setLoading(true);
    setError(null);
    setRoutes(null);
    onPreviewPath(undefined);
    try {
      const result = await api.findRoutes(fromId, toId, avoidCongested);
      setRoutes(result);
      if (result.length > 0) onPreviewPath(result[0].hubs.map((h) => h.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't find a route right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-[var(--font-display)] text-lg font-semibold">Route finder</h2>
        <p className="text-sm text-[var(--color-muted)] mt-1">
          Walks the road network 1–5 hops to surface alternate routes between two hubs, ranked by
          distance.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-xs uppercase tracking-wide text-[var(--color-muted)] font-[var(--font-mono)]">
          From
          <select
            value={fromId}
            onChange={(e) => setFromId(e.target.value)}
            className="mt-1 w-full rounded border border-[var(--color-border)] bg-[var(--color-panel-raised)] px-3 py-2 text-sm text-[var(--color-text)]"
          >
            {hubs.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs uppercase tracking-wide text-[var(--color-muted)] font-[var(--font-mono)]">
          To
          <select
            value={toId}
            onChange={(e) => setToId(e.target.value)}
            className="mt-1 w-full rounded border border-[var(--color-border)] bg-[var(--color-panel-raised)] px-3 py-2 text-sm text-[var(--color-text)]"
          >
            {hubs.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
        <input
          type="checkbox"
          checked={avoidCongested}
          onChange={(e) => setAvoidCongested(e.target.checked)}
          className="accent-[var(--color-accent)]"
        />
        Avoid high-congestion roads
      </label>

      <button
        onClick={search}
        disabled={loading}
        className="w-full rounded bg-[var(--color-accent)] py-2.5 text-sm font-medium text-[var(--color-ink)] hover:opacity-90 disabled:opacity-50"
      >
        {loading ? "Searching…" : "Find routes"}
      </button>

      {error && <p className="text-sm text-[var(--color-high)]">{error}</p>}

      {routes && routes.length === 0 && !error && (
        <p className="text-sm text-[var(--color-muted)]">
          No route found within 5 hops{avoidCongested ? " while avoiding high-congestion roads" : ""}.
          Try unchecking the congestion filter.
        </p>
      )}

      {routes && routes.length > 0 && (
        <div className="space-y-3">
          {routes.map((route, i) => (
            <button
              key={i}
              onClick={() => onPreviewPath(route.hubs.map((h) => h.id))}
              className="w-full text-left rounded border border-[var(--color-border)] bg-[var(--color-panel-raised)] p-3 hover:border-[var(--color-accent)]/50 transition-colors"
            >
              <div className="flex items-center justify-between text-sm">
                <span className="font-[var(--font-mono)] font-medium">
                  {route.totalDistanceKm.toFixed(1)} km · ~{route.totalMinutes} min
                </span>
                <span className="text-xs text-[var(--color-muted)]">{route.hopCount} hops</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[var(--color-muted)]">
                {route.hubs.map((h, idx) => (
                  <span key={h.id} className="flex items-center gap-1.5">
                    {h.name}
                    {idx < route.legs.length && (
                      <>
                        <span>→</span>
                        <CongestionBadge level={route.legs[idx].congestion} />
                      </>
                    )}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
