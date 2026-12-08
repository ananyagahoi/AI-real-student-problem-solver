import { ChevronDown, GraduationCap, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { StudentContext } from '../types';

interface StudentContextControlProps {
  context: StudentContext;
  onSave: (next: StudentContext) => Promise<void> | void;
  isSaving?: boolean;
}

export function StudentContextControl({ context, onSave, isSaving }: StudentContextControlProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<StudentContext>(context);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraft(context);
  }, [context]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      ...draft,
      branch: draft.branch.trim() || 'B.Tech CSE',
      semester: draft.semester.trim() || 'Sem 5',
      hostel_block: draft.hostel_block.trim() || 'Hostel Block B',
      roll_no: draft.roll_no.trim(),
    });
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 max-w-full"
      >
        <GraduationCap className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
        <span className="truncate">
          {context.branch} · {context.semester} · {context.hostel_block}
          {context.roll_no ? ` · ${context.roll_no}` : ''}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Edit Student Context"
          className="absolute left-0 top-full z-50 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] p-4 shadow-xl"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Student Context
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Personalizes academic depth and pre-fills campus email drafts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close context popover"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Branch / Major
                </label>
                <input
                  type="text"
                  required
                  value={draft.branch}
                  onChange={(e) => setDraft({ ...draft, branch: e.target.value })}
                  placeholder="B.Tech CSE"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Semester
                </label>
                <input
                  type="text"
                  required
                  value={draft.semester}
                  onChange={(e) => setDraft({ ...draft, semester: e.target.value })}
                  placeholder="Sem 5"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Hostel Block
                </label>
                <input
                  type="text"
                  required
                  value={draft.hostel_block}
                  onChange={(e) => setDraft({ ...draft, hostel_block: e.target.value })}
                  placeholder="Hostel Block B"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Roll No. (Optional)
                </label>
                <input
                  type="text"
                  value={draft.roll_no}
                  onChange={(e) => setDraft({ ...draft, roll_no: e.target.value })}
                  placeholder="2215000412"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
              >
                {isSaving ? 'Saving...' : 'Save Context'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
