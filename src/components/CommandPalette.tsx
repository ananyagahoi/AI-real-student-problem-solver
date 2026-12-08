import { Flame, Moon, Search, Sun, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ProblemRecord } from '../types';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  problems: ProblemRecord[];
  onSelectProblem: (problem: ProblemRecord) => void;
  onSwitchToPanicMode: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function CommandPalette({
  isOpen,
  onClose,
  problems,
  onSelectProblem,
  onSwitchToPanicMode,
  darkMode,
  onToggleDarkMode,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) setQuery('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filtered = problems.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return `${p.normalized_topic} ${p.description}`.toLowerCase().includes(q);
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 backdrop-blur-xs pt-20 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search past solutions or run a quick action..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close command palette"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          <div className="px-2 py-1 text-xs font-medium text-slate-400">Quick Actions</div>
          <button
            type="button"
            onClick={() => {
              onSwitchToPanicMode();
              onClose();
            }}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Flame className="h-4 w-4 text-rose-500 shrink-0" />
            <span>Switch to Academic Panic Mode (Exam Tomorrow)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleDarkMode();
              onClose();
            }}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {darkMode ? (
              <Sun className="h-4 w-4 text-amber-500 shrink-0" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-500 shrink-0" />
            )}
            <span>{darkMode ? 'Switch to Light Mode' : 'Switch to Night-Study Dark Mode'}</span>
          </button>

          <div className="px-2 pt-3 pb-1 text-xs font-medium text-slate-400">
            Past Solutions ({filtered.length})
          </div>
          {filtered.length === 0 ? (
            <p className="px-3 py-4 text-xs text-slate-500 dark:text-slate-400">
              No matching past solutions found.
            </p>
          ) : (
            filtered.slice(0, 8).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectProblem(item);
                  onClose();
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.normalized_topic}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
                <span
                  className={`text-xs font-medium shrink-0 ${
                    item.category === 'ACADEMIC_PROBLEMS'
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {item.category === 'ACADEMIC_PROBLEMS' ? 'Academic' : 'Campus'}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
