import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Edit3,
  ExternalLink,
  Globe,
  Pin,
  Plug,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Integration,
  NodeKind,
  Platform,
  PlatformCategory,
  PlatformTelemetry,
} from '../../../shared/types';
import { formatMetricValue, formatRelativeTime } from '../../lib/format';
import { DataBadge, PanelFrame } from '../ui/Primitives';

interface Props {
  platforms: Platform[];
  integrations: Integration[];
  telemetry: Record<string, PlatformTelemetry>;
  onOpenPlatform: (platform: Platform) => void;
  onCreatePlatform: (payload: Partial<Platform>) => Promise<void>;
  onUpdatePlatform: (id: string, payload: Partial<Platform>) => Promise<void>;
  onDeletePlatform: (id: string) => Promise<void>;
  onReorderPlatforms: (orderedIds: string[]) => Promise<void>;
  onOpenIntegrationPrompt: (platformId: string) => void;
}

const CATEGORIES: PlatformCategory[] = [
  'FINTECH',
  'COMMERCE',
  'SAAS',
  'INFRASTRUCTURE',
  'AI_SYSTEMS',
  'VENTURE',
  'INTERNAL',
];

const ACCENT_PRESETS = ['#B5F36B', '#55C7FF', '#A78BFA', '#F59E0B', '#EF4444', '#38BDF8', '#34D399'];

export const PlatformsView: React.FC<Props> = ({
  platforms,
  integrations,
  telemetry,
  onOpenPlatform,
  onCreatePlatform,
  onUpdatePlatform,
  onDeletePlatform,
  onReorderPlatforms,
  onOpenIntegrationPrompt,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'ALL' | 'FAVORITES' | 'PINNED' | PlatformCategory>('ALL');
  const [selectedId, setSelectedId] = useState<string>(platforms[0]?.id || '');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Platform | null>(null);

  const [form, setForm] = useState({
    name: '',
    description: '',
    category: 'SAAS' as PlatformCategory,
    nodeKind: 'business' as NodeKind,
    mainUrl: '',
    adminDashboardUrl: '',
    statusPageUrl: '',
    accentColor: '#55C7FF',
    tags: '',
    notes: '',
    isPinned: false,
    isFavorite: false,
  });

  const recentlyOpened = useMemo(
    () =>
      [...platforms]
        .filter((p) => p.lastOpenedAt)
        .sort((a, b) => (b.lastOpenedAt || '').localeCompare(a.lastOpenedAt || ''))
        .slice(0, 4),
    [platforms]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return platforms.filter((p) => {
      if (catFilter === 'FAVORITES' && !p.isFavorite) return false;
      if (catFilter === 'PINNED' && !p.isPinned) return false;
      if (
        catFilter !== 'ALL' &&
        catFilter !== 'FAVORITES' &&
        catFilter !== 'PINNED' &&
        p.category !== catFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [platforms, search, catFilter]);

  const selectedPlatform = platforms.find((p) => p.id === selectedId) || filtered[0] || null;
  const selectedTel = selectedPlatform ? telemetry[selectedPlatform.id] : undefined;
  const selectedInt = selectedPlatform
    ? integrations.find((i) => i.platformId === selectedPlatform.id)
    : undefined;

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      name: '',
      description: '',
      category: 'SAAS',
      nodeKind: 'business',
      mainUrl: 'https://',
      adminDashboardUrl: 'https://',
      statusPageUrl: '',
      accentColor: '#B5F36B',
      tags: '',
      notes: '',
      isPinned: false,
      isFavorite: false,
    });
    setModalOpen(true);
  };

  const openEditModal = (plat: Platform) => {
    setEditing(plat);
    setForm({
      name: plat.name,
      description: plat.description,
      category: plat.category,
      nodeKind: plat.nodeKind,
      mainUrl: plat.mainUrl,
      adminDashboardUrl: plat.adminDashboardUrl,
      statusPageUrl: plat.statusPageUrl || '',
      accentColor: plat.accentColor,
      tags: plat.tags.join(', '),
      notes: plat.notes,
      isPinned: plat.isPinned,
      isFavorite: plat.isFavorite,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Partial<Platform> = {
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      nodeKind: form.nodeKind,
      mainUrl: form.mainUrl.trim(),
      adminDashboardUrl: form.adminDashboardUrl.trim() || form.mainUrl.trim(),
      statusPageUrl: form.statusPageUrl.trim() || undefined,
      accentColor: form.accentColor,
      tags: form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      notes: form.notes.trim(),
      isPinned: form.isPinned,
      isFavorite: form.isFavorite,
    };
    if (editing) {
      await onUpdatePlatform(editing.id, payload);
    } else {
      await onCreatePlatform(payload);
    }
    setModalOpen(false);
  };

  const movePlatform = (id: string, dir: -1 | 1) => {
    const idx = platforms.findIndex((p) => p.id === id);
    const targetIdx = idx + dir;
    if (idx === -1 || targetIdx < 0 || targetIdx >= platforms.length) return;
    const ids = platforms.map((p) => p.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(targetIdx, 0, moved);
    onReorderPlatforms(ids);
  };

  return (
    <div className="space-y-3">
      {/* Top Toolbar */}
      <div className="bg-[#10151B] border border-[#222B35] p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="SEARCH PLATFORMS, TAGS, CATEGORIES..."
              className="bg-[#080A0D] border border-[#222B35] focus:border-[#55C7FF] pl-8 pr-3 py-1.5 text-xs font-mono-tech text-slate-200 outline-none w-72"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(['ALL', 'PINNED', 'FAVORITES', ...CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-2 py-1 text-[10px] font-mono-tech border transition-colors ${
                  catFilter === cat
                    ? 'bg-[#55C7FF]/15 border-[#55C7FF]/50 text-[#55C7FF]'
                    : 'bg-[#080A0D] border-[#222B35] text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tech font-semibold bg-[#B5F36B] text-[#080A0D] hover:bg-[#c5fa82] transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          REGISTER PLATFORM
        </button>
      </div>

      {/* Recently Opened Strip */}
      {recentlyOpened.length > 0 && (
        <div className="bg-[#0C1015] border border-[#222B35] px-3 py-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech text-slate-400 mr-1">
            <Clock className="w-3 h-3 text-[#55C7FF]" />
            RECENTLY OPENED:
          </span>
          {recentlyOpened.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onOpenPlatform(p)}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono-tech bg-[#10151B] border border-[#222B35] hover:border-[#B5F36B]/50 text-slate-200"
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: p.accentColor }} />
              {p.name}
              <span className="text-slate-500">{formatRelativeTime(p.lastOpenedAt)}</span>
              <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
            </button>
          ))}
        </div>
      )}

      {/* Registry Grid + Profile Inspector */}
      <div className="grid grid-cols-12 gap-3">
        <div className="col-span-12 lg:col-span-7 space-y-2">
          {filtered.map((plat, index) => {
            const tel = telemetry[plat.id];
            const isSelected = selectedPlatform?.id === plat.id;

            return (
              <div
                key={plat.id}
                onClick={() => setSelectedId(plat.id)}
                className={`bg-[#121820] border transition-colors p-3.5 cursor-pointer ${
                  isSelected ? 'border-[#55C7FF] bg-[#161F2A]' : 'border-[#283341] hover:border-[#3D4F63]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: plat.accentColor }}
                      />
                      <h3 className="text-sm font-bold tracking-wide text-white">{plat.name}</h3>
                      <span className="text-[11px] font-mono-tech px-2 py-0.5 border border-[#2C3847] bg-[#0B0F14] text-slate-300">
                        {plat.category}
                      </span>
                      <DataBadge mode={tel?.dataMode || 'disconnected'} />
                    </div>
                    <p className="text-xs text-slate-300 mt-1.5 line-clamp-2 leading-relaxed">{plat.description}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-mono-tech text-slate-400">
                      <span className="truncate max-w-[280px] text-slate-300">
                        ADMIN: {plat.adminDashboardUrl || 'NOT SET'}
                      </span>
                      {plat.tags.map((t) => (
                        <span key={t} className="px-1.5 py-0.5 bg-[#0B0F14] border border-[#26313E] text-slate-300">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdatePlatform(plat.id, { isPinned: !plat.isPinned });
                        }}
                        title="Pin platform"
                        className={`p-1 border ${
                          plat.isPinned
                            ? 'border-[#B5F36B]/50 text-[#B5F36B] bg-[#B5F36B]/10'
                            : 'border-[#222B35] text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        <Pin className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdatePlatform(plat.id, { isFavorite: !plat.isFavorite });
                        }}
                        title="Favorite"
                        className={`p-1 border ${
                          plat.isFavorite
                            ? 'border-amber-500/50 text-amber-400 bg-amber-500/10'
                            : 'border-[#222B35] text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        <Star className={`w-3 h-3 ${plat.isFavorite ? 'fill-amber-400' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          movePlatform(plat.id, -1);
                        }}
                        disabled={index === 0}
                        title="Move up"
                        className="p-1 border border-[#222B35] text-slate-400 hover:text-slate-200 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          movePlatform(plat.id, 1);
                        }}
                        disabled={index === filtered.length - 1}
                        title="Move down"
                        className="p-1 border border-[#222B35] text-slate-400 hover:text-slate-200 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenIntegrationPrompt(plat.id);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono-tech border border-[#A78BFA]/40 bg-[#A78BFA]/10 text-[#A78BFA] hover:bg-[#A78BFA]/20"
                      >
                        <Sparkles className="w-3 h-3" />
                        GENERATE INTEGRATION PROMPT
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenPlatform(plat);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-mono-tech font-semibold bg-[#B5F36B]/15 border border-[#B5F36B]/50 text-[#B5F36B] hover:bg-[#B5F36B]/25"
                      >
                        <ExternalLink className="w-3 h-3" />
                        LAUNCH ADMIN
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Platform Profile Inspector */}
        <div className="col-span-12 lg:col-span-5">
          {selectedPlatform ? (
            <PanelFrame
              title={`PLATFORM PROFILE // ${selectedPlatform.name}`}
              code={selectedPlatform.slug.toUpperCase()}
              accentColor={selectedPlatform.accentColor}
              badge={<DataBadge mode={selectedTel?.dataMode || 'disconnected'} />}
              actions={
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(selectedPlatform)}
                    className="p-1 border border-[#222B35] hover:border-[#55C7FF] text-slate-300"
                    title="Edit platform"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePlatform(selectedPlatform.id)}
                    className="p-1 border border-[#222B35] hover:border-red-500 text-slate-400 hover:text-red-400"
                    title="Remove platform"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              }
            >
              <div className="p-3.5 space-y-4 text-xs">
                <p className="text-slate-300 leading-relaxed">{selectedPlatform.description}</p>

                <div className="grid grid-cols-1 gap-2 font-mono-tech text-[11px]">
                  <div className="bg-[#0B0F14] border border-[#222B35] p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] text-slate-500">ADMIN DASHBOARD URL (DEFAULT LAUNCH)</div>
                      <div className="text-[#B5F36B] truncate">{selectedPlatform.adminDashboardUrl}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenPlatform(selectedPlatform)}
                      className="px-2.5 py-1 bg-[#B5F36B] text-[#080A0D] font-bold text-[10px] shrink-0"
                    >
                      OPEN TAB ↗
                    </button>
                  </div>

                  {selectedPlatform.mainUrl && (
                    <a
                      href={selectedPlatform.mainUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="bg-[#0B0F14] border border-[#222B35] hover:border-[#55C7FF] p-2 flex items-center justify-between text-slate-300"
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <Globe className="w-3.5 h-3.5 text-[#55C7FF]" />
                        MAIN WEBSITE: {selectedPlatform.mainUrl}
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )}

                  {selectedPlatform.statusPageUrl && (
                    <a
                      href={selectedPlatform.statusPageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="bg-[#0B0F14] border border-[#222B35] hover:border-[#55C7FF] p-2 flex items-center justify-between text-slate-300"
                    >
                      <span className="truncate">PUBLIC STATUS: {selectedPlatform.statusPageUrl}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )}
                </div>

                {/* Telemetry Summary */}
                <div className="border-t border-[#222B35] pt-3">
                  <div className="flex items-center justify-between mb-2 font-mono-tech text-[10px] text-slate-400">
                    <span>TELEMETRY & INTEGRATION STATUS</span>
                    <span>
                      {selectedInt ? selectedInt.status.toUpperCase() : 'NO INTEGRATION CONFIGURED'}
                    </span>
                  </div>

                  {selectedTel && Object.keys(selectedTel.metrics).length > 0 ? (
                    <div className="grid grid-cols-2 gap-2">
                      {Object.values(selectedTel.metrics).map((m) => (
                        <div key={m.key} className="bg-[#0B0F14] border border-[#222B35] p-2">
                          <div className="text-[10px] font-mono-tech text-slate-500">{m.label}</div>
                          <div className="text-sm font-mono-tech font-bold text-slate-100 mt-0.5">
                            {formatMetricValue(m.value, m.format)}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-[#0B0F14] border border-dashed border-[#222B35] p-3 text-[11px] font-mono-tech text-slate-500">
                      NO STATISTICS CONNECTED — PLATFORM OPERATES AS DIRECT DASHBOARD LAUNCHER UNTIL INTEGRATED.
                    </div>
                  )}
                </div>

                {selectedPlatform.notes && (
                  <div className="border-t border-[#222B35] pt-3">
                    <div className="text-[10px] font-mono-tech text-slate-500 mb-1">OPERATOR NOTES</div>
                    <div className="bg-[#0B0F14] border border-[#222B35] p-2.5 font-mono-tech text-[11px] text-slate-300">
                      {selectedPlatform.notes}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onOpenIntegrationPrompt(selectedPlatform.id)}
                  className="w-full py-2 font-mono-tech text-xs font-semibold bg-[#A78BFA]/15 border border-[#A78BFA]/50 text-[#A78BFA] hover:bg-[#A78BFA]/25 flex items-center justify-center gap-2"
                >
                  <Plug className="w-3.5 h-3.5" />
                  GENERATE INTEGRATION PROMPT & CONNECT STATS
                </button>
              </div>
            </PanelFrame>
          ) : (
            <div className="bg-[#10151B] border border-[#222B35] p-8 text-center text-xs font-mono-tech text-slate-500">
              SELECT A PLATFORM TO VIEW ITS PROFILE
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Platform Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#10151B] border border-[#344354] w-full max-w-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#222B35] bg-[#0B0F14]">
              <span className="font-mono-tech text-xs font-bold tracking-wider text-slate-100">
                {editing ? `EDIT PLATFORM // ${editing.name}` : 'REGISTER NEW PLATFORM'}
              </span>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs font-mono-tech">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">PLATFORM NAME *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. KASH"
                    className="w-full bg-[#080A0D] border border-[#222B35] focus:border-[#55C7FF] px-2.5 py-1.5 text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">CATEGORY</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as PlatformCategory })}
                    className="w-full bg-[#080A0D] border border-[#222B35] px-2.5 py-1.5 text-slate-100 outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 mb-1">DESCRIPTION</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short operational summary"
                  className="w-full bg-[#080A0D] border border-[#222B35] focus:border-[#55C7FF] px-2.5 py-1.5 text-slate-100 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">ADMIN DASHBOARD URL *</label>
                  <input
                    required
                    value={form.adminDashboardUrl}
                    onChange={(e) => setForm({ ...form, adminDashboardUrl: e.target.value })}
                    placeholder="https://admin.example.com"
                    className="w-full bg-[#080A0D] border border-[#222B35] focus:border-[#B5F36B] px-2.5 py-1.5 text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">MAIN WEBSITE URL</label>
                  <input
                    value={form.mainUrl}
                    onChange={(e) => setForm({ ...form, mainUrl: e.target.value })}
                    placeholder="https://example.com"
                    className="w-full bg-[#080A0D] border border-[#222B35] focus:border-[#55C7FF] px-2.5 py-1.5 text-slate-100 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">PUBLIC STATUS PAGE URL</label>
                  <input
                    value={form.statusPageUrl}
                    onChange={(e) => setForm({ ...form, statusPageUrl: e.target.value })}
                    placeholder="https://status.example.com"
                    className="w-full bg-[#080A0D] border border-[#222B35] px-2.5 py-1.5 text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">TOPOLOGY NODE TYPE</label>
                  <select
                    value={form.nodeKind}
                    onChange={(e) => setForm({ ...form, nodeKind: e.target.value as NodeKind })}
                    className="w-full bg-[#080A0D] border border-[#222B35] px-2.5 py-1.5 text-slate-100 outline-none"
                  >
                    <option value="business">BUSINESS</option>
                    <option value="api">API SERVICE</option>
                    <option value="infra">INFRASTRUCTURE</option>
                    <option value="external">EXTERNAL RAIL</option>
                    <option value="project">R&D PROJECT</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">TAGS (COMMA SEPARATED)</label>
                  <input
                    value={form.tags}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                    placeholder="payments, prod, core"
                    className="w-full bg-[#080A0D] border border-[#222B35] px-2.5 py-1.5 text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">ACCENT COLOR</label>
                  <div className="flex items-center gap-1.5 pt-1">
                    {ACCENT_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setForm({ ...form, accentColor: c })}
                        className={`w-5 h-5 border ${
                          form.accentColor === c ? 'border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 mb-1">NOTES</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full bg-[#080A0D] border border-[#222B35] px-2.5 py-1.5 text-slate-100 outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#222B35]">
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 text-slate-300">
                    <input
                      type="checkbox"
                      checked={form.isPinned}
                      onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
                    />
                    PINNED
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-slate-300">
                    <input
                      type="checkbox"
                      checked={form.isFavorite}
                      onChange={(e) => setForm({ ...form, isFavorite: e.target.checked })}
                    />
                    FAVORITE
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-3 py-1.5 border border-[#222B35] text-slate-300"
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-[#B5F36B] text-[#080A0D] font-bold"
                  >
                    {editing ? 'SAVE CHANGES' : 'REGISTER'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
