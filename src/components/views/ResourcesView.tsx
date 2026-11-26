import React, { useMemo, useState } from 'react';
import { ExternalLink, FolderCode, Plus, Search, Star, Trash2, X } from 'lucide-react';
import type { ResourceCategory, ResourceItem } from '../../../shared/types';
import { formatRelativeTime } from '../../lib/format';
import { PanelFrame } from '../ui/Primitives';

interface Props {
  resources: ResourceItem[];
  onCreate: (payload: Partial<ResourceItem>) => Promise<void>;
  onUpdate: (id: string, payload: Partial<ResourceItem>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpenResource: (item: ResourceItem) => void;
}

const CATEGORIES: ResourceCategory[] = [
  'GITHUB',
  'REPLIT',
  'HOSTING',
  'DATABASE',
  'API_DOCS',
  'CLOUD_INFRA',
  'DESIGN',
  'AI_TOOLS',
  'BOOKMARKS',
];

export const ResourcesView: React.FC<Props> = ({
  resources,
  onCreate,
  onUpdate,
  onDelete,
  onOpenResource,
}) => {
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<'ALL' | 'FAVORITES' | ResourceCategory>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    url: 'https://',
    category: 'GITHUB' as ResourceCategory,
    description: '',
    tags: '',
    isFavorite: false,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resources.filter((r) => {
      if (cat === 'FAVORITES' && !r.isFavorite) return false;
      if (cat !== 'ALL' && cat !== 'FAVORITES' && r.category !== cat) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.url.toLowerCase().includes(q) ||
        r.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [resources, search, cat]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreate({
      title: form.title.trim(),
      url: form.url.trim(),
      category: form.category,
      description: form.description.trim(),
      tags: form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      isFavorite: form.isFavorite,
    });
    setModalOpen(false);
    setForm({
      title: '',
      url: 'https://',
      category: 'GITHUB',
      description: '',
      tags: '',
      isFavorite: false,
    });
  };

  return (
    <div className="space-y-3">
      <div className="bg-[#10151B] border border-[#222B35] p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="SEARCH REPOS, CLOUD CONSOLES, DOCS..."
              className="bg-[#080A0D] border border-[#222B35] focus:border-[#55C7FF] pl-8 pr-3 py-1.5 text-xs font-mono-tech text-slate-200 outline-none w-72"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(['ALL', 'FAVORITES', ...CATEGORIES] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`px-2 py-1 text-[10px] font-mono-tech border ${
                  cat === c
                    ? 'bg-[#55C7FF]/15 border-[#55C7FF]/50 text-[#55C7FF]'
                    : 'bg-[#080A0D] border-[#222B35] text-slate-400 hover:text-slate-200'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tech font-semibold bg-[#B5F36B] text-[#080A0D] hover:bg-[#c5fa82]"
        >
          <Plus className="w-3.5 h-3.5" />
          ADD RESOURCE
        </button>
      </div>

      <PanelFrame title="DEVELOPER TOOLS & INFRASTRUCTURE BOOKMARKS" code="RES-01">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 p-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-[#151C25] border border-[#2B3746] hover:border-[#55C7FF]/70 p-3.5 flex flex-col justify-between gap-3 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono-tech font-semibold text-[#7CD6FF] bg-[#55C7FF]/12 border border-[#55C7FF]/35 px-2 py-0.5">
                      {item.category}
                    </span>
                    <h3 className="text-sm font-bold text-white mt-2 truncate">{item.title}</h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUpdate(item.id, { isFavorite: !item.isFavorite })}
                      className="p-1 border border-[#222B35] text-slate-400 hover:text-amber-400"
                    >
                      <Star
                        className={`w-3 h-3 ${item.isFavorite ? 'text-amber-400 fill-amber-400' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      className="p-1 border border-[#222B35] text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.description}</p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {item.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[10px] font-mono-tech px-1.5 py-0.5 bg-[#10151B] border border-[#1E2630] text-slate-400"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#1A222B] text-[10px] font-mono-tech">
                <span className="text-slate-500 truncate max-w-[180px]">
                  {item.lastOpenedAt ? `OPENED ${formatRelativeTime(item.lastOpenedAt)}` : item.url}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenResource(item)}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-[#55C7FF]/10 border border-[#55C7FF]/35 text-[#55C7FF] hover:bg-[#55C7FF]/20"
                >
                  <FolderCode className="w-3 h-3" />
                  LAUNCH
                  <ExternalLink className="w-2.5 h-2.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </PanelFrame>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#10151B] border border-[#344354] w-full max-w-md">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#222B35] bg-[#0B0F14]">
              <span className="font-mono-tech text-xs font-bold text-slate-100">ADD TOOL OR RESOURCE</span>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs font-mono-tech">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">TITLE *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full bg-[#080A0D] border border-[#222B35] px-2.5 py-1.5 text-slate-100 outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">URL *</label>
                <input
                  required
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  className="w-full bg-[#080A0D] border border-[#222B35] px-2.5 py-1.5 text-slate-100 outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">CATEGORY</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as ResourceCategory })}
                  className="w-full bg-[#080A0D] border border-[#222B35] px-2.5 py-1.5 text-slate-100 outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">DESCRIPTION</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full bg-[#080A0D] border border-[#222B35] px-2.5 py-1.5 text-slate-100 outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">TAGS</label>
                <input
                  value={form.tags}
                  onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  placeholder="infra, docs, repo"
                  className="w-full bg-[#080A0D] border border-[#222B35] px-2.5 py-1.5 text-slate-100 outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 border border-[#222B35] text-slate-300"
                >
                  CANCEL
                </button>
                <button type="submit" className="px-4 py-1.5 bg-[#B5F36B] text-[#080A0D] font-bold">
                  SAVE RESOURCE
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
