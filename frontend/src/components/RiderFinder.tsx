import { useEffect, useState } from "react";
import { api, type Hub, type RiderAtHub, type RiderRecommendation, ApiError } from "../lib/api";

interface Props {
  hubs: Hub[];
  selectedHubId: string;
  onSelectHub: (hubId: string) => void;
}

export function RiderFinder({ hubs, selectedHubId, onSelectHub }: Props) {
  const [stationed, setStationed] = useState<RiderAtHub[] | null>(null);
  const [recommended, setRecommended] = useState<RiderRecommendation[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedHubId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([api.ridersAtHub(selectedHubId), api.recommendRiders(selectedHubId)])
      .then(([s, r]) => {
        if (cancelled) return;
        setStationed(s);
        setRecommended(r);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : "Couldn't load riders right now.");
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [selectedHubId]);

  const hub = hubs.find((h) => h.id === selectedHubId);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-[var(--font-display)] text-lg font-semibold">Rider finder</h2>
        <p className="text-sm text-[var(--color-muted)] mt-1">
          Pick a hub to see who's stationed there, and who else in the network has a track record
          nearby.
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

      {loading && <p className="text-sm text-[var(--color-muted)]">Loading riders…</p>}
      {error && <p className="text-sm text-[var(--color-high)]">{error}</p>}

      {!loading && !error && (
        <>
          <section>
            <h3 className="text-xs uppercase tracking-wide text-[var(--color-muted)] font-[var(--font-mono)] mb-2">
              Stationed at {hub?.name ?? "this hub"}
            </h3>
            {stationed && stationed.length === 0 && (
              <p className="text-sm text-[var(--color-muted)]">No riders currently stationed here.</p>
            )}
            <ul className="space-y-2">
              {stationed?.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between rounded border border-[var(--color-border)] bg-[var(--color-panel-raised)] px-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-medium">{r.name}</p>
                    <p className="text-xs text-[var(--color-muted)] font-[var(--font-mono)]">
                      {r.phone}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-[var(--font-mono)] text-[var(--color-accent)]">★ {r.rating}</p>
                    <p className="text-xs text-[var(--color-muted)]">{r.completedDeliveries} done</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="text-xs uppercase tracking-wide text-[var(--color-muted)] font-[var(--font-mono)] mb-2">
              Recommended (active within 2 hops)
            </h3>
            {recommended && recommended.length === 0 && (
              <p className="text-sm text-[var(--color-muted)]">
                No delivery history nearby yet — this hub's neighbourhood is still building a track
                record.
              </p>
            )}
            <ul className="space-y-2">
              {recommended?.map((r) => (
                <li
                  key={r.id}
                  className="rounded border border-[var(--color-accent)]/25 bg-[var(--color-accent)]/5 px-3 py-2 text-sm"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-medium">{r.name}</p>
                    <p className="font-[var(--font-mono)] text-[var(--color-accent)]">★ {r.rating}</p>
                  </div>
                  <p className="text-xs text-[var(--color-muted)] mt-1">
                    {r.completedNearby} completed nearby
                    {r.currentHub ? ` · based at ${r.currentHub}` : ""}
                  </p>
                  {r.zonesCovered.length > 0 && (
                    <p className="text-xs text-[var(--color-muted)] mt-1 font-[var(--font-mono)]">
                      {r.zonesCovered.join(" · ")}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
