import { useMemo } from "react";
import type { Hub, HubLink } from "../lib/api";
import { MAP_HEIGHT, MAP_WIDTH, projectHubs } from "../lib/projection";

const CONGESTION_COLOR: Record<string, string> = {
  low: "#34d399",
  medium: "#fbbf24",
  high: "#f87171",
};

interface Props {
  hubs: Hub[];
  links: HubLink[];
  selectedHubId?: string | null;
  highlightPath?: string[]; // ordered hub ids
  onSelectHub?: (hubId: string) => void;
}

export function NetworkMap({ hubs, links, selectedHubId, highlightPath, onSelectHub }: Props) {
  const positions = useMemo(() => projectHubs(hubs), [hubs]);

  const highlightEdges = useMemo(() => {
    const set = new Set<string>();
    if (!highlightPath) return set;
    for (let i = 0; i < highlightPath.length - 1; i++) {
      set.add(`${highlightPath[i]}__${highlightPath[i + 1]}`);
      set.add(`${highlightPath[i + 1]}__${highlightPath[i]}`);
    }
    return set;
  }, [highlightPath]);

  if (hubs.length === 0) {
    return (
      <div className="flex h-[460px] items-center justify-center text-[var(--color-muted)] text-sm">
        No hubs to display yet.
      </div>
    );
  }

  return (
    <svg
      viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
      className="w-full h-auto select-none"
      role="img"
      aria-label="Hub road network map"
    >
      <defs>
        <marker id="pulse-dot" markerWidth="6" markerHeight="6" refX="3" refY="3">
          <circle cx="3" cy="3" r="3" fill="var(--color-accent)" />
        </marker>
      </defs>

      {/* road links */}
      {links.map((link) => {
        const a = positions.get(link.fromId);
        const b = positions.get(link.toId);
        if (!a || !b) return null;
        const isHighlighted = highlightEdges.has(`${link.fromId}__${link.toId}`);
        return (
          <g key={`${link.fromId}-${link.toId}`}>
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={isHighlighted ? "var(--color-accent)" : CONGESTION_COLOR[link.congestion]}
              strokeWidth={isHighlighted ? 3 : 1.5}
              strokeOpacity={isHighlighted ? 0.95 : 0.35}
              strokeDasharray={isHighlighted ? "0" : "0"}
            />
            {isHighlighted && (
              <circle r="3" fill="var(--color-accent)">
                <animateMotion
                  dur="1.4s"
                  repeatCount="indefinite"
                  path={`M${a.x},${a.y} L${b.x},${b.y}`}
                />
              </circle>
            )}
          </g>
        );
      })}

      {/* hub nodes */}
      {hubs.map((hub) => {
        const pos = positions.get(hub.id);
        if (!pos) return null;
        const isSelected = selectedHubId === hub.id;
        const isOnPath = highlightPath?.includes(hub.id);
        return (
          <g
            key={hub.id}
            transform={`translate(${pos.x}, ${pos.y})`}
            className={onSelectHub ? "cursor-pointer" : ""}
            onClick={() => onSelectHub?.(hub.id)}
          >
            <circle
              r={isSelected || isOnPath ? 9 : 6.5}
              fill={isOnPath ? "var(--color-accent)" : "var(--color-panel-raised)"}
              stroke={isSelected ? "var(--color-accent)" : "var(--color-border)"}
              strokeWidth={isSelected ? 2.5 : 1.5}
            />
            <text
              y={-14}
              textAnchor="middle"
              className="fill-[var(--color-text)]"
              style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}
            >
              {hub.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
