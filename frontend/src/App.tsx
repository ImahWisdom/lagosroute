import { useEffect, useState } from "react";
import { api, type Hub, type HubLink, type HealthStatus, ApiError } from "./lib/api";
import { StatusBanner } from "./components/StatusBanner";
import { NetworkMap } from "./components/NetworkMap";
import { RouteFinder } from "./components/RouteFinder";
import { RiderFinder } from "./components/RiderFinder";
import { ZoneReach } from "./components/ZoneReach";

type Tab = "route" | "riders" | "reach";

function App() {
  const [health, setHealth] = useState<"checking" | "connected" | "unreachable">("checking");
  const [healthError, setHealthError] = useState<string | undefined>();
  const [hubs, setHubs] = useState<Hub[]>([]);
  const [links, setLinks] = useState<HubLink[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("route");
  const [selectedHubId, setSelectedHubId] = useState<string>("");
  const [previewPath, setPreviewPath] = useState<string[] | undefined>(undefined);

  const checkHealth = async () => {
    setHealth("checking");
    try {
      const status: HealthStatus = await api.health();
      setHealth(status.database === "connected" ? "connected" : "unreachable");
      setHealthError(status.error);
    } catch {
      setHealth("unreachable");
      setHealthError("Can't reach the API server itself — is it running?");
    }
  };

  const loadData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [hubsData, linksData] = await Promise.all([api.hubs(), api.hubLinks()]);
      setHubs(hubsData);
      setLinks(linksData);
      if (hubsData.length > 0) setSelectedHubId(hubsData[0].id);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : "Couldn't load the network.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkHealth();
    loadData();
  }, []);

  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--color-border)] px-6 py-5">
        <div className="mx-auto max-w-7xl flex items-baseline justify-between">
          <div>
            <h1 className="font-[var(--font-display)] text-2xl font-bold tracking-tight">
              LagosRoute
            </h1>
            <p className="text-sm text-[var(--color-muted)] mt-0.5">
              Delivery network console — hubs, riders and routes as a graph
            </p>
          </div>
          <span className="hidden sm:inline text-xs font-[var(--font-mono)] text-[var(--color-muted)]">
            {hubs.length} hubs · {links.length} road links
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-4">
        <StatusBanner status={health} error={healthError} onRetry={checkHealth} />
      </div>

      <main className="mx-auto max-w-7xl px-6 pb-16">
        {loading && (
          <div className="flex h-96 items-center justify-center text-[var(--color-muted)] text-sm">
            Loading the network…
          </div>
        )}

        {!loading && loadError && (
          <div className="rounded border border-[var(--color-high)]/30 bg-[var(--color-high)]/5 p-6 text-center text-[var(--color-high)] text-sm">
            {loadError}
            <div className="mt-3">
              <button
                onClick={loadData}
                className="rounded border border-[var(--color-high)]/50 px-3 py-1.5 text-xs uppercase tracking-wide hover:bg-[var(--color-high)]/10"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {!loading && !loadError && hubs.length === 0 && (
          <div className="rounded border border-[var(--color-border)] bg-[var(--color-panel)] p-10 text-center text-[var(--color-muted)] text-sm">
            No hubs found. Run the seed script (<code className="font-[var(--font-mono)]">npm run seed</code>{" "}
            in the backend) to load the sample Lagos delivery network.
          </div>
        )}

        {!loading && !loadError && hubs.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-[1.6fr_1fr] gap-6">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-[var(--font-display)] text-sm font-semibold text-[var(--color-muted)] uppercase tracking-wide">
                  Network map
                </h2>
                <div className="flex items-center gap-3 text-[11px] text-[var(--color-muted)] font-[var(--font-mono)]">
                  <span className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-low)]" /> low
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-medium)]" /> medium
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-high)]" /> high
                  </span>
                </div>
              </div>
              <NetworkMap
                hubs={hubs}
                links={links}
                selectedHubId={selectedHubId}
                highlightPath={previewPath}
                onSelectHub={(id) => {
                  setSelectedHubId(id);
                  setPreviewPath(undefined);
                }}
              />
            </div>

            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-5">
              <div className="flex gap-1 mb-5 rounded-md bg-[var(--color-panel-raised)] p-1">
                {(
                  [
                    ["route", "Routes"],
                    ["riders", "Riders"],
                    ["reach", "Zone reach"],
                  ] as [Tab, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setTab(key)}
                    className={`flex-1 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                      tab === key
                        ? "bg-[var(--color-accent)] text-[var(--color-ink)]"
                        : "text-[var(--color-muted)] hover:text-[var(--color-text)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {tab === "route" && <RouteFinder hubs={hubs} onPreviewPath={setPreviewPath} />}
              {tab === "riders" && (
                <RiderFinder hubs={hubs} selectedHubId={selectedHubId} onSelectHub={setSelectedHubId} />
              )}
              {tab === "reach" && (
                <ZoneReach hubs={hubs} selectedHubId={selectedHubId} onSelectHub={setSelectedHubId} />
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
