import { Router, Request, Response, NextFunction } from "express";
import { listHubs, listHubLinks } from "../services/hubService";
import { listZones, reachableZones } from "../services/zoneService";
import { listRidersAtHub, recommendRiders } from "../services/riderService";
import { findRoutes } from "../services/routeService";

const router = Router();

// Wrap async handlers so thrown/rejected errors reach Express's error middleware
// instead of crashing the process or hanging the request.
const asyncHandler =
  (fn: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };

router.get(
  "/hubs",
  asyncHandler(async (_req, res) => {
    const hubs = await listHubs();
    res.json({ hubs });
  })
);

router.get(
  "/hub-links",
  asyncHandler(async (_req, res) => {
    const links = await listHubLinks();
    res.json({ links });
  })
);

router.get(
  "/zones",
  asyncHandler(async (_req, res) => {
    const zones = await listZones();
    res.json({ zones });
  })
);

router.get(
  "/zones/reachable",
  asyncHandler(async (req, res) => {
    const hubId = String(req.query.hubId ?? "");
    const maxHops = Number(req.query.maxHops ?? 2);
    if (!hubId) {
      res.status(400).json({ error: "hubId query parameter is required" });
      return;
    }
    const zones = await reachableZones(hubId, maxHops);
    res.json({ zones });
  })
);

router.get(
  "/hubs/:hubId/riders",
  asyncHandler(async (req, res) => {
    const riders = await listRidersAtHub(req.params.hubId);
    res.json({ riders });
  })
);

router.get(
  "/hubs/:hubId/recommend-riders",
  asyncHandler(async (req, res) => {
    const limit = Number(req.query.limit ?? 5);
    const riders = await recommendRiders(req.params.hubId, limit);
    res.json({ riders });
  })
);

router.get(
  "/routes",
  asyncHandler(async (req, res) => {
    const from = String(req.query.from ?? "");
    const to = String(req.query.to ?? "");
    const avoidCongested = String(req.query.avoidCongested ?? "false") === "true";
    const maxHops = Number(req.query.maxHops ?? 5);

    if (!from || !to) {
      res.status(400).json({ error: "'from' and 'to' query parameters are required" });
      return;
    }
    if (from === to) {
      res.status(400).json({ error: "'from' and 'to' must be different hubs" });
      return;
    }

    const routes = await findRoutes(from, to, avoidCongested, maxHops);
    res.json({ routes });
  })
);

export default router;
