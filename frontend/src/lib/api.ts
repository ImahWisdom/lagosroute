const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export interface Hub {
  id: string;
  name: string;
  lat: number;
  lng: number;
  zones: string[];
  riderCount: number;
}

export interface HubLink {
  fromId: string;
  toId: string;
  distanceKm: number;
  avgMinutes: number;
  congestion: "low" | "medium" | "high";
}

export interface Zone {
  id: string;
  name: string;
  customerCount: number;
  servingHubs: string[];
}

export interface ReachableZone {
  zoneId: string;
  zoneName: string;
  hopCount: number;
}

export interface RiderAtHub {
  id: string;
  name: string;
  phone: string;
  rating: number;
  completedDeliveries: number;
}

export interface RiderRecommendation {
  id: string;
  name: string;
  rating: number;
  completedNearby: number;
  zonesCovered: string[];
  currentHub: string | null;
}

export interface RouteOption {
  hubs: { id: string; name: string }[];
  legs: { distanceKm: number; avgMinutes: number; congestion: string }[];
  totalDistanceKm: number;
  totalMinutes: number;
  hopCount: number;
}

export interface HealthStatus {
  server: string;
  database: "connected" | "unreachable";
  error?: string;
}

class ApiError extends Error {}

async function request<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`);
  } catch {
    throw new ApiError("Can't reach the LagosRoute API. Is the backend server running?");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(body?.error ?? `Request failed (${res.status})`);
  }
  return body as T;
}

export const api = {
  health: () => request<HealthStatus>("/api/health"),
  hubs: () => request<{ hubs: Hub[] }>("/api/hubs").then((r) => r.hubs),
  hubLinks: () => request<{ links: HubLink[] }>("/api/hub-links").then((r) => r.links),
  zones: () => request<{ zones: Zone[] }>("/api/zones").then((r) => r.zones),
  reachableZones: (hubId: string, maxHops: number) =>
    request<{ zones: ReachableZone[] }>(
      `/api/zones/reachable?hubId=${encodeURIComponent(hubId)}&maxHops=${maxHops}`
    ).then((r) => r.zones),
  ridersAtHub: (hubId: string) =>
    request<{ riders: RiderAtHub[] }>(`/api/hubs/${encodeURIComponent(hubId)}/riders`).then(
      (r) => r.riders
    ),
  recommendRiders: (hubId: string, limit = 5) =>
    request<{ riders: RiderRecommendation[] }>(
      `/api/hubs/${encodeURIComponent(hubId)}/recommend-riders?limit=${limit}`
    ).then((r) => r.riders),
  findRoutes: (from: string, to: string, avoidCongested: boolean, maxHops = 5) =>
    request<{ routes: RouteOption[] }>(
      `/api/routes?from=${encodeURIComponent(from)}&to=${encodeURIComponent(
        to
      )}&avoidCongested=${avoidCongested}&maxHops=${maxHops}`
    ).then((r) => r.routes),
};

export { ApiError };
