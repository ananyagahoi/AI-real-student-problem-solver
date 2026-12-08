import { Command, LogOut, Menu, Moon, Sun, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { CommandPalette } from './components/CommandPalette';
import { InputWorkspace } from './components/InputWorkspace';
import { OutputWorkspace } from './components/OutputWorkspace';
import { PastSolutionsSidebar } from './components/PastSolutionsSidebar';
import { SolveSphereOrb } from './components/SolveSphereOrb';
import { StudentContextControl } from './components/StudentContextControl';
import {
  fetchCurrentUser,
  fetchProblemHistory,
  fetchTrendingTopics,
  generateFollowupEmail,
  getStoredToken,
  patchStudentContext,
  setStoredToken,
  simplifyProblemSolution,
  solveProblemStream,
  updateProblemStatus,
} from './services/api';
import type {
  AcademicStructuredSolution,
  CampusStatus,
  OrbState,
  PreferredLanguage,
  ProblemCategory,
  ProblemRecord,
  StudentContext,
  TrendingTopicItem,
  UrgencyMode,
  UserProfile,
} from './types';

const GUEST_CONTEXT_KEY = 'solvesphere_guest_context';
const GUEST_HISTORY_KEY = 'solvesphere_guest_history';
const THEME_KEY = 'solvesphere_theme';

const DEFAULT_CONTEXT: StudentContext = {
  branch: 'B.Tech CSE',
  semester: 'Sem 5',
  roll_no: '',
  hostel_block: 'Hostel Block B',
  preferred_language: 'EN',
};

const NEXT_STATUS: Record<CampusStatus, CampusStatus> = {
  DRAFTED: 'SENT',
  SENT: 'RESOLVED',
  RESOLVED: 'DRAFTED',
};

function loadGuestContext(): StudentContext {
  try {
    const raw = localStorage.getItem(GUEST_CONTEXT_KEY);
    if (raw) {
      return { ...DEFAULT_CONTEXT, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_CONTEXT;
}

function loadGuestHistory(): ProblemRecord[] {
  try {
    const raw = localStorage.getItem(GUEST_HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // ignore
  }
  return [];
}

export default function App() {
  // Theme state
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Auth & context state
  const [user, setUser] = useState<UserProfile | null>(null);
  const [studentContext, setStudentContext] = useState<StudentContext>(loadGuestContext);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [savingContext, setSavingContext] = useState(false);

  // Sidebar & global modals
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [commandOpen, setCommandOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<ProblemCategory | 'ALL'>('ALL');

  // Solver input state
  const [category, setCategory] = useState<ProblemCategory>('ACADEMIC_PROBLEMS');
  const [urgencyMode, setUrgencyMode] = useState<UrgencyMode>('PANIC_MODE');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);

  // Workspace output & streaming state
  const [orbState, setOrbState] = useState<OrbState>('idle');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [solveError, setSolveError] = useState<string | null>(null);
  const [activeProblem, setActiveProblem] = useState<ProblemRecord | null>(null);
  const [history, setHistory] = useState<ProblemRecord[]>(loadGuestHistory);
  const [trendingTopics, setTrendingTopics] = useState<TrendingTopicItem[]>([]);
  const [isSimplifying, setIsSimplifying] = useState(false);
  const [followupLoadingId, setFollowupLoadingId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Load trending topics + restore session
  useEffect(() => {
    fetchTrendingTopics()
      .then((res) => setTrendingTopics(res.trending))
      .catch(() => {});

    const token = getStoredToken();
    if (!token) return;

    fetchCurrentUser()
      .then(async (res) => {
        setUser(res.user);
        setStudentContext({
          branch: res.user.branch,
          semester: res.user.semester,
          roll_no: res.user.roll_no,
          hostel_block: res.user.hostel_block,
          preferred_language: res.user.preferred_language,
        });
        const hist = await fetchProblemHistory();
        setHistory(hist.problems);
      })
      .catch(() => {
        setStoredToken(null);
      });
  }, []);

  // Persist guest history locally when logged out
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify(history.slice(0, 25)));
      } catch {
        // ignore
      }
    }
  }, [history, user]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      if (filterCategory !== 'ALL' && item.category !== filterCategory) return false;
      if (!q) return true;
      return `${item.normalized_topic} ${item.description}`.toLowerCase().includes(q);
    });
  }, [history, searchQuery, filterCategory]);

  const handleSaveContext = async (next: StudentContext) => {
    setStudentContext(next);
    if (user) {
      setSavingContext(true);
      try {
        const res = await patchStudentContext(next);
        setUser(res.user);
        showToast('Student context updated.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to save context.');
      } finally {
        setSavingContext(false);
      }
    } else {
      try {
        localStorage.setItem(GUEST_CONTEXT_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      showToast('Context saved for this Guest session.');
    }
  };

  const handleLanguageChange = (lang: PreferredLanguage) => {
    void handleSaveContext({ ...studentContext, preferred_language: lang });
  };

  const handleAuthSuccess = async (token: string, profile: UserProfile) => {
    setStoredToken(token);
    setUser(profile);
    setStudentContext({
      branch: profile.branch,
      semester: profile.semester,
      roll_no: profile.roll_no,
      hostel_block: profile.hostel_block,
      preferred_language: profile.preferred_language,
    });
    try {
      const hist = await fetchProblemHistory();
      setHistory(hist.problems);
    } catch {
      // ignore
    }
    showToast(`Welcome back, ${profile.name}!`);
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setHistory(loadGuestHistory());
    setStudentContext(loadGuestContext());
    showToast('Signed out. Switched to Guest Mode.');
  };

  const handleSolve = async () => {
    if (description.trim().length < 5) {
      setSolveError('Please describe your problem in at least 5 characters.');
      return;
    }

    setSolveError(null);
    setIsSubmitting(true);
    setStreamingText('');
    setOrbState('thinking');
    setFocusMode(false);

    try {
      await solveProblemStream({
        category,
        urgency_mode: urgencyMode,
        language: studentContext.preferred_language,
        description: description.trim(),
        context: studentContext,
        imageFile,
        onDelta: (chunk) => {
          setStreamingText((prev) => prev + chunk);
        },
        onComplete: (problem) => {
          setActiveProblem(problem);
          setHistory((prev) => [problem, ...prev.filter((p) => p.id !== problem.id)]);
          setOrbState('solved');
          fetchTrendingTopics()
            .then((res) => setTrendingTopics(res.trending))
            .catch(() => {});
        },
      });
    } catch (err) {
      setOrbState('idle');
      setSolveError(
        err instanceof Error ? err.message : 'Unable to process request. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleChecklist = async (problem: ProblemRecord, itemId: string) => {
    const acad = problem.structured_solution as AcademicStructuredSolution;
    const baseItem = acad.study_checklist.find((i) => i.id === itemId);
    const currentVal = problem.checklist_progress?.[itemId] ?? baseItem?.completed ?? false;
    const nextProgress = {
      ...(problem.checklist_progress || {}),
      [itemId]: !currentVal,
    };

    const updatedProblem: ProblemRecord = {
      ...problem,
      checklist_progress: nextProgress,
    };

    setActiveProblem((curr) => (curr?.id === problem.id ? updatedProblem : curr));
    setHistory((prev) => prev.map((p) => (p.id === problem.id ? updatedProblem : p)));

    if (user && problem.user_id === user.id) {
      try {
        await updateProblemStatus(problem.id, { checklist_progress: nextProgress });
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not sync checklist.');
      }
    }
  };

  const handleSimplify = async (problem: ProblemRecord) => {
    if (problem.category !== 'ACADEMIC_PROBLEMS') return;
    setIsSimplifying(true);
    setOrbState('thinking');
    try {
      const acad = problem.structured_solution as AcademicStructuredSolution;
      const res = await simplifyProblemSolution({
        problemId: problem.id,
        description: problem.description,
        current_solution_markdown: acad.solution_markdown,
        language: problem.language,
        context: studentContext,
      });

      const updated: ProblemRecord = {
        ...problem,
        structured_solution: {
          ...acad,
          solution_markdown: `${res.simplified_markdown}\n\n---\n\n${acad.solution_markdown}`,
        },
      };
      setActiveProblem(updated);
      setHistory((prev) => prev.map((p) => (p.id === problem.id ? updated : p)));
      setOrbState('solved');
      showToast('Added a beginner-friendly analogy to the top of your solution.');
    } catch (err) {
      setOrbState('solved');
      showToast(err instanceof Error ? err.message : 'Could not simplify solution.');
    } finally {
      setIsSimplifying(false);
    }
  };

  const handleCycleCampusStatus = async (problem: ProblemRecord) => {
    const nextStatus = NEXT_STATUS[problem.status];
    const updatedLocal: ProblemRecord = { ...problem, status: nextStatus };

    setActiveProblem((curr) => (curr?.id === problem.id ? updatedLocal : curr));
    setHistory((prev) => prev.map((p) => (p.id === problem.id ? updatedLocal : p)));

    if (user && problem.user_id === user.id) {
      try {
        const res = await updateProblemStatus(problem.id, { status: nextStatus });
        setActiveProblem((curr) => (curr?.id === problem.id ? res.problem : curr));
        setHistory((prev) => prev.map((p) => (p.id === problem.id ? res.problem : p)));
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to update status.');
      }
    }
  };

  const handleGenerateFollowup = async (problem: ProblemRecord) => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('Log in to generate and sync follow-up reminder emails.');
      return;
    }
    setFollowupLoadingId(problem.id);
    try {
      const res = await generateFollowupEmail(problem.id);
      setActiveProblem(res.problem);
      setHistory((prev) => prev.map((p) => (p.id === problem.id ? res.problem : p)));
      showToast('Follow-up reminder email drafted and loaded into Editable Draft.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to draft follow-up email.');
    } finally {
      setFollowupLoadingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar */}
      <header
        className={`sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md transition-opacity ${
          focusMode ? 'opacity-25 pointer-events-none' : ''
        }`}
      >
        <div className="mx-auto flex h-16 items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6">
          {/* Zone 1: Brand Mark + Living Orb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Toggle Past Solutions sidebar"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <SolveSphereOrb state={orbState} />
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                SolveSphere AI
              </span>
            </div>
          </div>

          {/* Zone 2: Global Controls (Command Palette, Language Switcher, Theme Toggle) */}
          <div className="hidden md:flex items-center gap-4">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Command className="h-3.5 w-3.5" />
              <span>Search</span>
              <kbd className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                Ctrl+K
              </kbd>
            </button>

            <div
              role="group"
              aria-label="Language preference"
              className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1"
            >
              {(
                [
                  { id: 'EN', label: 'English' },
                  { id: 'HI', label: 'Hindi' },
                  { id: 'HINGLISH', label: 'Hinglish' },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => handleLanguageChange(lang.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    studentContext.preferred_language === lang.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={darkMode ? 'Light Mode' : 'Night-Study Dark Mode'}
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          {/* Zone 3: Auth Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
                  <span>{user.name}</span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Log Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="rounded-lg bg-slate-900 dark:bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
              >
                Log In / Register
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex flex-1 min-h-0">
        <div className={focusMode ? 'opacity-20 pointer-events-none transition-opacity' : 'flex'}>
          <PastSolutionsSidebar
            isOpen={sidebarOpen}
            onToggle={() => setSidebarOpen((v) => !v)}
            problems={filteredHistory}
            activeProblemId={activeProblem?.id || null}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            filterCategory={filterCategory}
            onFilterChange={setFilterCategory}
            onSelectProblem={(item) => {
              setActiveProblem(item);
              setCategory(item.category);
              setUrgencyMode(item.urgency_mode);
              setOrbState('solved');
              setFocusMode(false);
              if (window.innerWidth < 1024) setSidebarOpen(false);
            }}
            onCycleCampusStatus={handleCycleCampusStatus}
            onGenerateFollowup={handleGenerateFollowup}
            followupLoadingId={followupLoadingId}
            isAuthenticated={Boolean(user)}
          />
        </div>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6">
            {/* Sub-header Student Context Bar & Mobile Language Switcher */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 transition-opacity ${
                focusMode ? 'opacity-20 pointer-events-none' : ''
              }`}
            >
              <div className="space-y-1">
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                  AI-Powered Student Problem Solver
                </h1>
                <div className="flex flex-wrap items-center gap-3 pt-0.5">
                  <StudentContextControl
                    context={studentContext}
                    onSave={handleSaveContext}
                    isSaving={savingContext}
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {user ? 'Synced Account' : 'Guest Mode Active'}
                  </span>
                </div>
              </div>

              <div className="flex md:hidden items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {(['EN', 'HI', 'HINGLISH'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => handleLanguageChange(lang)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                      studentContext.preferred_language === lang
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                        : 'text-slate-500'
                    }`}
                  >
                    {lang === 'EN' ? 'EN' : lang === 'HI' ? 'HI' : 'Hinglish'}
                  </button>
                ))}
              </div>
            </div>

            {/* Step-by-Step Input Flow (dimmed in Focus Mode) */}
            <div className={focusMode ? 'opacity-20 pointer-events-none transition-opacity' : ''}>
              <InputWorkspace
                category={category}
                onCategoryChange={(nextCat) => {
                  setCategory(nextCat);
                  if (nextCat === 'CAMPUS_MAIN_ISSUES') {
                    setUrgencyMode('QUICK_FIX');
                  } else if (urgencyMode === 'QUICK_FIX') {
                    setUrgencyMode('PANIC_MODE');
                  }
                }}
                urgencyMode={urgencyMode}
                onUrgencyChange={setUrgencyMode}
                description={description}
                onDescriptionChange={setDescription}
                imageFile={imageFile}
                onImageChange={setImageFile}
                trendingTopics={trendingTopics}
                isSubmitting={isSubmitting}
                errorMessage={solveError}
                onSubmit={handleSolve}
              />
            </div>

            {/* Interactive Output Workspace */}
            <OutputWorkspace
              problem={activeProblem}
              isStreaming={isSubmitting}
              streamingText={streamingText}
              onToggleChecklist={handleToggleChecklist}
              onSimplify={handleSimplify}
              isSimplifying={isSimplifying}
              onCycleCampusStatus={handleCycleCampusStatus}
              onGenerateFollowup={handleGenerateFollowup}
              isGeneratingFollowup={followupLoadingId === activeProblem?.id}
              focusMode={focusMode}
              onToggleFocusMode={setFocusMode}
            />
          </div>
        </main>
      </div>

      {/* Non-blocking Auth Modal & Command Palette */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        studentContext={studentContext}
        onSuccess={handleAuthSuccess}
      />

      <CommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        problems={history}
        onSelectProblem={(item) => {
          setActiveProblem(item);
          setCategory(item.category);
          setUrgencyMode(item.urgency_mode);
          setOrbState('solved');
        }}
        onSwitchToPanicMode={() => {
          setCategory('ACADEMIC_PROBLEMS');
          setUrgencyMode('PANIC_MODE');
          showToast('Switched to Academic Panic Mode.');
        }}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
