import React, { useMemo, useState } from 'react';
import { Activity, ExternalLink, Plug, X } from 'lucide-react';
import type { Integration, Platform, PlatformTelemetry } from '../../../shared/types';
import { formatMetricValue } from '../../lib/format';
import { DataBadge, PanelFrame } from '../ui/Primitives';

interface Props {
  platforms: Platform[];
  integrations: Integration[];
  telemetry: Record<string, PlatformTelemetry>;
  onOpenPlatform: (platform: Platform) => void;
  onGoToIntegration: (platformId: string) => void;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
}

interface PositionedNode {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  color: string;
  platform?: Platform;
  status: string;
  isCore?: boolean;
}

export const NetworkTopologyWidget: React.FC<Props> = ({
  platforms,
  integrations,
  telemetry,
  onOpenPlatform,
  onGoToIntegration,
  dragHandleProps,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const { nodes, edges } = useMemo(() => {
    const cx = 270;
    const cy = 165;
    const list: PositionedNode[] = [
      {
        id: 'COMMAND_CORE',
        label: 'COMMAND OS',
        sublabel: 'CORE ENGINE',
        x: cx,
        y: cy,
        color: '#B5F36B',
        status: 'nominal',
        isCore: true,
      },
    ];

    const count = Math.max(1, platforms.length);
    platforms.forEach((p, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
      const rx = p.nodeKind === 'business' ? 182 : 148;
      const ry = p.nodeKind === 'business' ? 116 : 98;
      const tel = telemetry[p.id];
      list.push({
        id: p.id,
        label: p.name,
        sublabel: p.nodeKind.toUpperCase(),
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
        color: p.accentColor,
        platform: p,
        status: tel?.health.status || 'unlinked',
      });
    });

    const nodeMap = new Map(list.map((n) => [n.id, n]));
    const edgeList: Array<{ from: PositionedNode; to: PositionedNode; color: string; active: boolean }> = [];

    for (const n of list) {
      if (n.isCore) continue;
      edgeList.push({
        from: list[0],
        to: n,
        color: n.color,
        active: n.status === 'nominal' || n.status === 'degraded',
      });
    }

    for (const p of platforms) {
      const src = nodeMap.get(p.id);
      if (!src) continue;
      for (const targetId of p.connections) {
        const dst = nodeMap.get(targetId);
        if (dst) {
          edgeList.push({
            from: src,
            to: dst,
            color: '#55C7FF',
            active: src.status !== 'unlinked',
          });
        }
      }
    }

    return { nodes: list, edges: edgeList };
  }, [platforms, telemetry]);

  const selectedPlatform = platforms.find((p) => p.id === selectedId);
  const selectedTel = selectedPlatform ? telemetry[selectedPlatform.id] : undefined;
  const selectedInt = selectedPlatform
    ? integrations.find((i) => i.platformId === selectedPlatform.id)
    : undefined;

  return (
    <PanelFrame
      title="ECOSYSTEM TOPOLOGY MESH"
      code="NET-05"
      badge={
        <span className="text-[11px] font-mono-tech font-semibold text-[#7CD6FF] bg-[#55C7FF]/12 border border-[#55C7FF]/35 px-2 py-0.5">
          {platforms.length} NODES
        </span>
      }
      dragHandleProps={dragHandleProps}
    >
      <div className="relative bg-[#0B0F14] min-h-[320px] flex flex-col">
        <svg viewBox="0 0 540 335" className="w-full h-[300px] select-none">
          <defs>
            <radialGradient id="core-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#B5F36B" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#B5F36B" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Radar rings */}
          <circle cx="270" cy="165" r="152" fill="none" stroke="#1E2936" strokeDasharray="3 4" />
          <circle cx="270" cy="165" r="100" fill="none" stroke="#1E2936" strokeDasharray="2 4" />
          <circle cx="270" cy="165" r="64" fill="url(#core-glow)" />

          {/* Animated connections */}
          {edges.map((e, i) => {
            const isHighlighted =
              hoveredId === e.from.id ||
              hoveredId === e.to.id ||
              selectedId === e.from.id ||
              selectedId === e.to.id;
            return (
              <line
                key={`${e.from.id}-${e.to.id}-${i}`}
                x1={e.from.x}
                y1={e.from.y}
                x2={e.to.x}
                y2={e.to.y}
                stroke={isHighlighted ? e.color : e.active ? `${e.color}80` : '#2B3746'}
                strokeWidth={isHighlighted ? 2.2 : 1.3}
                strokeDasharray={e.active ? '5 4' : '2 4'}
                className={e.active ? 'animate-dash-flow' : ''}
              />
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const isSelected = selectedId === node.id;
            const isHovered = hoveredId === node.id;
            const r = node.isCore ? 21 : node.platform?.nodeKind === 'business' ? 15 : 12;
            const displayName = node.label.length > 15 ? `${node.label.slice(0, 14)}…` : node.label;
            const labelW = Math.max(54, displayName.length * 6.8 + 12);

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                className={node.isCore ? 'cursor-default' : 'cursor-pointer'}
                onMouseEnter={() => setHoveredId(node.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => {
                  if (!node.isCore) setSelectedId(node.id === selectedId ? null : node.id);
                }}
              >
                {node.status === 'nominal' && (
                  <circle
                    r={r + 6}
                    fill="none"
                    stroke={node.color}
                    strokeOpacity={isSelected || isHovered ? 0.75 : 0.3}
                    strokeWidth="1.2"
                  />
                )}
                <circle
                  r={r}
                  fill="#10151B"
                  stroke={isSelected || isHovered ? '#FFFFFF' : node.color}
                  strokeWidth={isSelected ? 2.5 : 1.8}
                />
                <circle
                  r={node.isCore ? 6 : 4}
                  fill={node.status === 'unlinked' ? '#64748B' : node.color}
                  className={node.status === 'nominal' ? 'animate-pulse-dot' : ''}
                />

                {/* Crisp dark pill backdrop behind text so lines never obscure node labels */}
                <rect
                  x={-labelW / 2}
                  y={r + 5}
                  width={labelW}
                  height={18}
                  rx={2}
                  fill="#080A0D"
                  fillOpacity={0.92}
                  stroke={isSelected || isHovered ? node.color : '#222B35'}
                  strokeWidth="1"
                />
                <text
                  y={r + 17}
                  textAnchor="middle"
                  className="fill-slate-100 text-[10px] font-mono-tech font-bold tracking-wider"
                >
                  {displayName}
                </text>
              </g>
            );
          })}
        </svg>

        {selectedPlatform ? (
          <div className="border-t border-[#283341] bg-[#141B24] p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tech">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: selectedPlatform.accentColor }}
                />
                <span className="font-bold text-white">{selectedPlatform.name}</span>
                <DataBadge mode={selectedTel?.dataMode || 'disconnected'} />
                <span className="text-[11px] text-slate-300">
                  {selectedTel?.health.latencyMs ? `${selectedTel.health.latencyMs}ms` : 'NO PING'}
                </span>
              </div>
              <div className="flex flex-wrap gap-3 mt-1.5 text-[11px] text-slate-300">
                {Object.values(selectedTel?.metrics || {})
                  .slice(0, 3)
                  .map((m) => (
                    <span key={m.key}>
                      {m.label}:{' '}
                      <strong className="text-white">
                        {formatMetricValue(m.value, m.format)}
                      </strong>
                    </span>
                  ))}
                {Object.keys(selectedTel?.metrics || {}).length === 0 && (
                  <span className="text-slate-300">
                    {selectedInt?.status === 'error'
                      ? `ERR: ${selectedInt.lastError}`
                      : 'Direct admin launch available — telemetry optional'}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onOpenPlatform(selectedPlatform)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#B5F36B]/20 text-[#B5F36B] border border-[#B5F36B]/50 hover:bg-[#B5F36B]/30"
              >
                <ExternalLink className="w-3 h-3" />
                DASHBOARD
              </button>
              <button
                type="button"
                onClick={() => onGoToIntegration(selectedPlatform.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#55C7FF]/15 text-[#7CD6FF] border border-[#55C7FF]/45 hover:bg-[#55C7FF]/25"
              >
                <Plug className="w-3 h-3" />
                INTEGRATE
              </button>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="p-1 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="border-t border-[#222B35] bg-[#0D1218] px-3.5 py-2 flex items-center justify-between text-[11px] font-mono-tech text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#55C7FF]" />
              CLICK ANY NODE TO INSPECT OR LAUNCH
            </span>
            <span className="text-[#B5F36B]">MESH: ACTIVE</span>
          </div>
        )}
      </div>
    </PanelFrame>
  );
};
