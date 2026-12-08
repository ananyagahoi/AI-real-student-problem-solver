import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mail,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import type { CampusStatus, ProblemCategory, ProblemRecord } from '../types';

interface PastSolutionsSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  problems: ProblemRecord[];
  activeProblemId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filterCategory: ProblemCategory | 'ALL';
  onFilterChange: (cat: ProblemCategory | 'ALL') => void;
  onSelectProblem: (problem: ProblemRecord) => void;
  onCycleCampusStatus: (problem: ProblemRecord) => void;
  onGenerateFollowup: (problem: ProblemRecord) => void;
  followupLoadingId: string | null;
  isAuthenticated: boolean;
}

const NEXT_STATUS: Record<CampusStatus, CampusStatus> = {
  DRAFTED: 'SENT',
  SENT: 'RESOLVED',
  RESOLVED: 'DRAFTED',
};

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function PastSolutionsSidebar({
  isOpen,
  onToggle,
  problems,
  activeProblemId,
  searchQuery,
  onSearchChange,
  filterCategory,
  onFilterChange,
  onSelectProblem,
  onCycleCampusStatus,
  onGenerateFollowup,
  followupLoadingId,
  isAuthenticated,
}: PastSolutionsSidebarProps) {
  if (!isOpen) {
    return (
      <aside className="hidden lg:flex flex-col items-center border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] py-4 px-2 w-14 shrink-0">
        <button
          type="button"
          onClick={onToggle}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          title="Expand Past Solutions"
          aria-label="Expand Past Solutions sidebar"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      className="fixed inset-y-0 left-0 z-40 w-80 lg:static lg:z-auto flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] shrink-0 transition-transform duration-200"
      aria-label="Past Solutions"
    >
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Past Solutions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAuthenticated ? 'Synced to your account' : 'Saved in current session'}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggle}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          title="Collapse sidebar"
          aria-label="Collapse Past Solutions sidebar"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      <div className="p-3 space-y-2.5 border-b border-slate-200 dark:border-slate-800">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search history..."
            aria-label="Search past solutions"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900/70 p-1">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'ACADEMIC_PROBLEMS', label: 'Academic' },
              { id: 'CAMPUS_MAIN_ISSUES', label: 'Campus' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilterChange(tab.id)}
              className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filterCategory === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
        {problems.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <Sparkles className="mx-auto mb-2.5 h-6 w-6 text-slate-400" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No saved solutions yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Solve an academic concept or campus issue to build your personal archive.
            </p>
          </div>
        ) : (
          problems.map((item) => {
            const isActive = item.id === activeProblemId;
            const isAcademic = item.category === 'ACADEMIC_PROBLEMS';
            const statusLabel =
              item.status === 'RESOLVED'
                ? 'Resolved'
                : item.status === 'SENT'
                  ? 'Sent'
                  : 'Drafted';

            return (
              <div
                key={item.id}
                className={`p-3.5 transition-colors ${
                  isActive
                    ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectProblem(item)}
                  className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        isAcademic
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {isAcademic ? 'Academic' : 'Campus'}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatRelativeTime(item.created_at)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-2">
                    {item.normalized_topic}
                  </p>
                </button>

                {!isAcademic && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onCycleCampusStatus(item)}
                      title={`Click to advance status to ${NEXT_STATUS[item.status]}`}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        item.status === 'RESOLVED'
                          ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                          : item.status === 'SENT'
                            ? 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {item.status === 'RESOLVED' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : item.status === 'SENT' ? (
                        <Send className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                      <span>{statusLabel}</span>
                    </button>

                    {item.status === 'SENT' && (
                      <button
                        type="button"
                        disabled={followupLoadingId === item.id}
                        onClick={() => onGenerateFollowup(item)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 dark:border-amber-700 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>
                          {followupLoadingId === item.id
                            ? 'Drafting...'
                            : 'Generate Follow-up Email'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
