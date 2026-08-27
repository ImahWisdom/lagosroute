import { useEffect, useState } from "react";
import { api, type Hub, type ReachableZone, ApiError } from "../lib/api";

interface Props {
  hubs: Hub[];
  selectedHubId: string;
  onSelectHub: (hubId: string) => void;
}

export function ZoneReach({ hubs, selectedHubId, onSelectHub }: Props) {
  const [maxHops, setMaxHops] = useState(2);
  const [zones, setZones] = useState<ReachableZone[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedHubId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .reachableZones(selectedHubId, maxHops)
      .then((z) => !cancelled && setZones(z))
      .catch((err) => !cancelled && setError(err instanceof ApiError ? err.message : "Couldn't load zones."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [selectedHubId, maxHops]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-[var(--font-display)] text-lg font-semibold">Zone reach</h2>
        <p className="text-sm text-[var(--color-muted)] mt-1">
          Which zones can a hub realistically serve within a given number of road hops?
        </p>
      </div>

      <label className="block text-xs uppercase tracking-wide text-[var(--color-muted)] font-[var(--font-mono)]">
        Hub
        <select
          value={selectedHubId}
          onChange={(e) => onSelectHub(e.target.value)}
          className="mt-1 w-full rounded border border-[var(--color-border)] bg-[var(--color-panel-raised)] px-3 py-2 text-sm text-[var(--color-text)]"
        >
          {hubs.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-xs uppercase tracking-wide text-[var(--color-muted)] font-[var(--font-mono)]">
        Max hops: <span className="text-[var(--color-accent)]">{maxHops}</span>
        <input
          type="range"
          min={1}
          max={4}
          value={maxHops}
          onChange={(e) => setMaxHops(Number(e.target.value))}
          className="mt-2 w-full accent-[var(--color-accent)]"
        />
      </label>

      {loading && <p className="text-sm text-[var(--color-muted)]">Loading…</p>}
      {error && <p className="text-sm text-[var(--color-high)]">{error}</p>}

      {!loading && !error && zones && zones.length === 0 && (
        <p className="text-sm text-[var(--color-muted)]">No zones reachable within {maxHops} hop(s).</p>
      )}

      {!loading && !error && zones && zones.length > 0 && (
        <ul className="space-y-1.5">
          {zones.map((z) => (
            <li
              key={z.zoneId}
              className="flex items-center justify-between rounded border border-[var(--color-border)] bg-[var(--color-panel-raised)] px-3 py-2 text-sm"
            >
              <span>{z.zoneName}</span>
              <span className="font-[var(--font-mono)] text-xs text-[var(--color-muted)]">
                {z.hopCount} hop{z.hopCount === 1 ? "" : "s"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
