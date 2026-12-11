import React, { useState } from 'react';
import { MapLayout, Project } from '../../types';
import {
  Layers,
  Plus,
  Copy,
  Trash2,
  Edit2,
  Check,
  X,
  Calendar,
  Building,
  CheckCircle2,
  ExternalLink,
  AlertTriangle,
  FolderOpen
} from 'lucide-react';

interface LayoutsManagerModalProps {
  isOpen: boolean;
  layouts: MapLayout[];
  projects: Project[];
  activeLayoutId: string | null;
  onSelectLayout: (layoutId: string) => void;
  onCreateNewLayout: (name: string, colony: string, projectId: string) => void;
  onDuplicateLayout: (layoutId: string) => void;
  onDeleteLayout: (layoutId: string) => void;
  onRenameLayout: (layoutId: string, newName: string, newColony?: string) => void;
  onClose: () => void;
}

export const LayoutsManagerModal: React.FC<LayoutsManagerModalProps> = ({
  isOpen,
  layouts,
  projects,
  activeLayoutId,
  onSelectLayout,
  onCreateNewLayout,
  onDuplicateLayout,
  onDeleteLayout,
  onRenameLayout,
  onClose
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [selectedColonyFilter, setSelectedColonyFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Extract unique colonies from existing layouts
  const uniqueColonies = React.useMemo(() => {
    const set = new Set<string>();
    layouts.forEach((l) => {
      const col = l.colony || l.projectName;
      if (col && col.trim()) set.add(col.trim());
    });
    return Array.from(set).sort();
  }, [layouts]);

  // New layout form toggle
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColony, setNewColony] = useState('');
  const [newProjectId, setNewProjectId] = useState(projects[0]?.id || 'proj_green_valley');

  // Inline rename state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renamingName, setRenamingName] = useState('');
  const [renamingColony, setRenamingColony] = useState('');

  // Delete confirmation dialog
  const [deletingLayout, setDeletingLayout] = useState<MapLayout | null>(null);

  if (!isOpen) return null;

  const filteredLayouts = layouts.filter((l) => {
    if (selectedProjectId !== 'all' && l.projectId !== selectedProjectId) return false;
    if (selectedColonyFilter !== 'all') {
      const col = l.colony || l.projectName || '';
      if (col.toLowerCase() !== selectedColonyFilter.toLowerCase()) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const col = (l.colony || l.projectName || '').toLowerCase();
      return l.name.toLowerCase().includes(q) || col.includes(q) || (l.description && l.description.toLowerCase().includes(q));
    }
    return true;
  });

  const handleStartCreate = () => {
    setIsCreating(true);
    setNewName(`Colony Map ${layouts.length + 1}`);
    setNewColony(uniqueColonies[0] || 'Green Valley');
    if (projects.length > 0) setNewProjectId(projects[0].id);
  };

  const handleConfirmCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const colonyVal = newColony.trim() || 'Green Valley';
    onCreateNewLayout(newName.trim(), colonyVal, newProjectId);
    setIsCreating(false);
    onClose();
  };

  const handleStartRename = (layout: MapLayout, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingId(layout.id);
    setRenamingName(layout.name);
    setRenamingColony(layout.colony || layout.projectName || '');
  };

  const handleSaveRename = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (renamingName.trim()) {
      onRenameLayout(id, renamingName.trim(), renamingColony.trim() || undefined);
    }
    setRenamingId(null);
  };

  const handleConfirmDelete = () => {
    if (!deletingLayout) return;
    onDeleteLayout(deletingLayout.id);
    setDeletingLayout(null);
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="layouts-manager-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150"
      >
        <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h2 id="layouts-manager-title" className="text-base font-bold text-white tracking-tight">
                  Colony Map Layouts
                </h2>
                <p className="text-xs text-slate-400">
                  Switch between colony layouts, blueprint versions, or create a new map
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleStartCreate}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-lg shadow-emerald-950/40 transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>New Layout</span>
              </button>
              <button
                onClick={onClose}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Create new layout bar */}
          {isCreating && (
            <form
              onSubmit={handleConfirmCreate}
              className="p-4 bg-slate-950/60 border-b border-slate-800 flex flex-wrap items-center gap-3 animate-in slide-in-from-top-2"
            >
              <div className="flex-1 min-w-[180px]">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Map Name *</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Master Layout Phase 1"
                  className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex-1 min-w-[180px]">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Colony Name *</label>
                <input
                  type="text"
                  required
                  value={newColony}
                  onChange={(e) => setNewColony(e.target.value)}
                  placeholder="e.g. Rosewood Enclave, Green Valley"
                  className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="w-48">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Project</label>
                <select
                  value={newProjectId}
                  onChange={(e) => setNewProjectId(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 pt-5">
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-sm"
                >
                  Create & Open
                </button>
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Filter Bar */}
          <div className="px-6 py-3 border-b border-slate-800/80 bg-slate-950/30 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-400">Project:</span>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="px-2.5 py-1 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  <option value="all">All Projects</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {uniqueColonies.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400">Colony:</span>
                  <select
                    value={selectedColonyFilter}
                    onChange={(e) => setSelectedColonyFilter(e.target.value)}
                    className="px-2.5 py-1 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="all">All Colonies</option>
                    {uniqueColonies.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <input
              type="text"
              placeholder="Search map or colony..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 w-48"
            />
          </div>

          {/* Layouts List */}
          <div className="p-6 overflow-y-auto flex-1 space-y-3">
            {filteredLayouts.length === 0 ? (
              <div className="py-16 text-center text-slate-400">
                <Layers className="w-10 h-10 mx-auto text-slate-600 mb-2" />
                <p className="text-sm font-semibold text-white">No Colony Layouts Found</p>
                <p className="text-xs text-slate-500 mt-1">
                  Click "+ New Layout" to start drafting a new colony map layout.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredLayouts.map((layout) => {
                  const isActive = layout.id === activeLayoutId;
                  const availableCount = layout.plots.filter((p) => p.status === 'available').length;
                  const reservedCount = layout.plots.filter((p) => p.status === 'reserved').length;
                  const soldCount = layout.plots.filter((p) => p.status === 'sold').length;
                  const layoutColony = layout.colony || layout.projectName || 'Green Valley';

                  return (
                    <div
                      key={layout.id}
                      onClick={() => {
                        onSelectLayout(layout.id);
                        onClose();
                      }}
                      className={`group relative rounded-xl border p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                        isActive
                          ? 'border-emerald-500/80 bg-emerald-950/20 ring-1 ring-emerald-500/30'
                          : 'border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Top row */}
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          {renamingId === layout.id ? (
                            <div className="flex flex-col gap-1.5 flex-1" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={renamingName}
                                  onChange={(e) => setRenamingName(e.target.value)}
                                  placeholder="Map Name"
                                  className="w-full px-2 py-1 bg-slate-900 border border-emerald-500 rounded text-xs text-white focus:outline-none"
                                  autoFocus
                                />
                                <button
                                  onClick={(e) => handleSaveRename(layout.id, e)}
                                  className="p-1 text-emerald-400 hover:bg-slate-800 rounded"
                                  title="Save"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setRenamingId(null);
                                  }}
                                  className="p-1 text-slate-400 hover:bg-slate-800 rounded"
                                  title="Cancel"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <input
                                type="text"
                                value={renamingColony}
                                onChange={(e) => setRenamingColony(e.target.value)}
                                placeholder="Colony Name (e.g. Rosewood Enclave)"
                                className="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">
                                {layout.name}
                              </h3>
                              {isActive && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                  Active
                                </span>
                              )}
                            </div>
                          )}

                          <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={(e) => handleStartRename(layout, e)}
                              title="Rename map or colony"
                              className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDuplicateLayout(layout.id);
                              }}
                              title="Duplicate layout"
                              className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition-colors"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeletingLayout(layout);
                              }}
                              title="Delete layout"
                              className="p-1 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Colony & Project info badge */}
                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-800/80 text-[11px] text-emerald-300 font-medium">
                            Colony: {layoutColony}
                          </span>
                          <span className="text-slate-500 text-[11px]">
                            {layout.projectName || 'Project'}
                          </span>
                        </div>

                        {layout.description && (
                          <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{layout.description}</p>
                        )}
                      </div>

                      {/* Bottom status & plots row */}
                      <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2.5">
                          <span className="font-semibold text-white">{layout.plots.length} Plots</span>
                          <span className="text-emerald-400">● {availableCount} Avail</span>
                          <span className="text-amber-400">● {reservedCount} Resv</span>
                          <span className="text-rose-400">● {soldCount} Sold</span>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-slate-500">
                          <Calendar className="w-3 h-3" />
                          <span>{layout.updatedAt.split('T')[0]}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {deletingLayout && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm animate-in fade-in"
        >
          <div className="relative w-full max-w-md bg-slate-900 border border-rose-900/50 rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-950/80 border border-rose-800 flex items-center justify-center text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Delete Layout?</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Are you sure you want to permanently delete layout <span className="text-white font-semibold">"{deletingLayout.name}"</span> containing {deletingLayout.plots.length} demarcated plots?
                </p>
                <p className="text-[11px] text-rose-400 mt-2">
                  Existing inventory plot records linked to bookings or sales will not be destroyed.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingLayout(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl shadow-lg shadow-rose-950/40 transition-colors"
              >
                Delete Layout
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
