import {
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  HelpCircle,
  Layers,
  ListChecks,
  Mail,
  RotateCw,
  Send,
  Share2,
  Timer,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  AcademicStructuredSolution,
  CampusStatus,
  CampusStructuredSolution,
  EmailDraft,
  ProblemRecord,
} from '../types';
import { exportSolutionToPdf } from '../utils/pdfExport';
import { FocusPomodoroTimer } from './FocusPomodoroTimer';
import { RichMarkdownWithJargon } from './RichMarkdownWithJargon';

interface OutputWorkspaceProps {
  problem: ProblemRecord | null;
  isStreaming: boolean;
  streamingText: string;
  onToggleChecklist: (problem: ProblemRecord, itemId: string) => void;
  onSimplify: (problem: ProblemRecord) => Promise<void>;
  isSimplifying: boolean;
  onCycleCampusStatus: (problem: ProblemRecord) => void;
  onGenerateFollowup: (problem: ProblemRecord) => Promise<void>;
  isGeneratingFollowup: boolean;
  focusMode: boolean;
  onToggleFocusMode: (next: boolean) => void;
}

type AcademicTab = 'solution' | 'checklist' | 'flashcards' | 'quiz';
type CampusTab = 'steps' | 'email';

export function OutputWorkspace({
  problem,
  isStreaming,
  streamingText,
  onToggleChecklist,
  onSimplify,
  isSimplifying,
  onCycleCampusStatus,
  onGenerateFollowup,
  isGeneratingFollowup,
  focusMode,
  onToggleFocusMode,
}: OutputWorkspaceProps) {
  const [academicTab, setAcademicTab] = useState<AcademicTab>('solution');
  const [campusTab, setCampusTab] = useState<CampusTab>('steps');

  // Flashcards state
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Quiz state
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});

  // Campus live editable email state
  const [editableDraft, setEditableDraft] = useState<EmailDraft>({
    subject: '',
    recipient_suggestion: '',
    body: '',
  });

  // UI feedback states
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showReasoning, setShowReasoning] = useState(false);

  useEffect(() => {
    setCardIndex(0);
    setFlipped(false);
    setSelectedAnswers({});
    setShowReasoning(false);
    if (problem?.category === 'ACADEMIC_PROBLEMS') {
      setAcademicTab('solution');
    } else if (problem?.category === 'CAMPUS_MAIN_ISSUES') {
      setCampusTab('steps');
      const campus = problem.structured_solution as CampusStructuredSolution;
      setEditableDraft(campus.email_draft);
    }
  }, [problem?.id]);

  // Keep editableDraft synced if a follow-up email was generated for the active problem
  useEffect(() => {
    if (problem?.category === 'CAMPUS_MAIN_ISSUES') {
      const campus = problem.structured_solution as CampusStructuredSolution;
      setEditableDraft(campus.email_draft);
    }
  }, [problem?.structured_solution]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  if (isStreaming) {
    return (
      <section
        aria-live="polite"
        aria-label="Generating solution"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              Thinking & Structuring Solution
            </p>
            <h2 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Building your personalized workspace...
            </h2>
          </div>
        </div>

        {streamingText ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-4">
            <RichMarkdownWithJargon markdown={streamingText} />
          </div>
        ) : null}

        <div className="space-y-3 animate-pulse" aria-hidden="true">
          <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-700" />
          <div className="h-4 w-5/6 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="h-16 rounded-xl bg-slate-200 dark:bg-slate-700" />
            <div className="h-16 rounded-xl bg-slate-200 dark:bg-slate-700" />
            <div className="h-16 rounded-xl bg-slate-200 dark:bg-slate-700" />
          </div>
        </div>
      </section>
    );
  }

  if (!problem) {
    return null;
  }

  const isAcademic = problem.category === 'ACADEMIC_PROBLEMS';
  const acad = isAcademic ? (problem.structured_solution as AcademicStructuredSolution) : null;
  const campus = !isAcademic ? (problem.structured_solution as CampusStructuredSolution) : null;

  const checklistItems = acad?.study_checklist || [];
  const completedCount = checklistItems.filter(
    (item) => problem.checklist_progress?.[item.id] ?? item.completed
  ).length;
  const checklistPct =
    checklistItems.length > 0 ? Math.round((completedCount / checklistItems.length) * 100) : 0;

  const flashcards = acad?.flashcards || [];
  const currentCard = flashcards[cardIndex];

  const quizQuestions = acad?.quiz || [];
  const answeredQuizCount = Object.keys(selectedAnswers).length;
  const correctQuizCount = quizQuestions.filter(
    (q, idx) => selectedAnswers[idx] === q.correct_index
  ).length;

  const fullCopyPayload = isAcademic && acad
    ? `${acad.normalized_topic}\n\n${acad.solution_markdown}`
    : campus
      ? `${campus.normalized_topic}\n\nSubject: ${editableDraft.subject}\nTo: ${editableDraft.recipient_suggestion}\n\n${editableDraft.body}`
      : '';

  const mailtoHref = campus
    ? `mailto:${encodeURIComponent(editableDraft.recipient_suggestion)}?subject=${encodeURIComponent(
        editableDraft.subject
      )}&body=${encodeURIComponent(editableDraft.body)}`
    : '#';

  const whatsappText = problem.structured_solution.whatsapp_summary || fullCopyPayload;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  const statusText: Record<CampusStatus, string> = {
    DRAFTED: 'Drafted',
    SENT: 'Sent',
    RESOLVED: 'Resolved',
  };

  return (
    <section
      aria-live="polite"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] overflow-hidden"
    >
      {/* Result Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-5 sm:px-6 py-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`font-semibold ${
                isAcademic
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {isAcademic ? 'Academic Workspace' : 'Campus Resolution'}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              {problem.urgency_mode === 'PANIC_MODE'
                ? 'Panic Mode'
                : problem.urgency_mode === 'DEEP_DIVE'
                  ? 'Deep Dive'
                  : 'Quick Fix'}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
              {new Date(problem.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
          <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-slate-100 text-balance">
            {problem.normalized_topic}
          </h2>
        </div>

        {/* Navigation Tabs */}
        {isAcademic ? (
          <div
            role="tablist"
            aria-label="Academic workspace sections"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-900/80 p-1"
          >
            {(
              [
                { id: 'solution', label: 'Solution', icon: BookOpen },
                { id: 'checklist', label: `Checklist (${completedCount}/${checklistItems.length})`, icon: ListChecks },
                { id: 'flashcards', label: `Flashcards (${flashcards.length})`, icon: Layers },
                { id: 'quiz', label: '3-Question Quiz', icon: Brain },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = academicTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setAcademicTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Campus workspace sections"
              className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-900/80 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={campusTab === 'steps'}
                onClick={() => setCampusTab('steps')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  campusTab === 'steps'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" />
                <span>Action Steps</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={campusTab === 'email'}
                onClick={() => setCampusTab('email')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  campusTab === 'email'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Editable Draft</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onCycleCampusStatus(problem)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                problem.status === 'RESOLVED'
                  ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : problem.status === 'SENT'
                    ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
              title="Click to cycle status: Drafted → Sent → Resolved"
            >
              {problem.status === 'RESOLVED' ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : problem.status === 'SENT' ? (
                <Send className="h-3.5 w-3.5" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
              <span>Status: {statusText[problem.status]}</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Content Body */}
      <div className="p-5 sm:p-6">
        {isAcademic && acad && (
          <>
            {academicTab === 'solution' && (
              <div className="space-y-4">
                {acad.jargon_glossary && acad.jargon_glossary.length > 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tip: Click any{' '}
                    <span className="border-b border-dotted border-indigo-500 text-indigo-600 dark:text-indigo-400 font-medium">
                      dotted-underlined term
                    </span>{' '}
                    for a 1-sentence plain-English definition.
                  </p>
                )}
                <RichMarkdownWithJargon
                  markdown={acad.solution_markdown}
                  glossary={acad.jargon_glossary}
                />
              </div>
            )}

            {academicTab === 'checklist' && (
              <div className={focusMode ? 'grid grid-cols-1 lg:grid-cols-3 gap-6 items-start' : 'space-y-4'}>
                <div className={focusMode ? 'lg:col-span-2 space-y-4' : 'space-y-4'}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Mastery Checklist
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {completedCount} of {checklistItems.length} completed ({checklistPct}%)
                      </p>
                    </div>

                    {!focusMode && (
                      <button
                        type="button"
                        onClick={() => onToggleFocusMode(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Timer className="h-4 w-4" />
                        <span>Start 25-Min Focus Session</span>
                      </button>
                    )}
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${checklistPct}%` }}
                    />
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/80">
                    {checklistItems.map((item) => {
                      const checked = problem.checklist_progress?.[item.id] ?? item.completed;
                      return (
                        <label
                          key={item.id}
                          className="flex items-start gap-3 p-3.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleChecklist(problem, item.id)}
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span
                            className={`text-sm ${
                              checked
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {item.task}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {focusMode && (
                  <FocusPomodoroTimer onClose={() => onToggleFocusMode(false)} />
                )}
              </div>
            )}

            {academicTab === 'flashcards' && (
              <div className="space-y-4">
                {currentCard ? (
                  <>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>Click card to flip between prompt and answer</span>
                      <span className="font-mono tabular-nums">
                        Card {cardIndex + 1} / {flashcards.length}
                      </span>
                    </div>

                    <div className="perspective-1000">
                      <button
                        type="button"
                        onClick={() => setFlipped((f) => !f)}
                        className={`relative w-full min-h-[220px] rounded-2xl transition-transform duration-500 preserve-3d cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                          flipped ? 'rotate-y-180' : ''
                        }`}
                        aria-label={flipped ? 'Show flashcard front' : 'Flip flashcard to see answer'}
                      >
                        {/* Front */}
                        <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-6 text-center">
                          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-2">
                            Prompt
                          </span>
                          <p className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 max-w-lg">
                            {currentCard.front}
                          </p>
                          <span className="mt-4 inline-flex items-center gap-1 text-xs text-slate-400">
                            <RotateCw className="h-3.5 w-3.5" />
                            <span>Tap to flip</span>
                          </span>
                        </div>

                        {/* Back */}
                        <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-6 text-center">
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-2">
                            Answer
                          </span>
                          <p className="text-base leading-relaxed text-slate-800 dark:text-slate-100 max-w-lg">
                            {currentCard.back}
                          </p>
                        </div>
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <button
                        type="button"
                        disabled={cardIndex === 0}
                        onClick={() => {
                          setFlipped(false);
                          setCardIndex((i) => Math.max(0, i - 1));
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        <span>Previous</span>
                      </button>

                      <button
                        type="button"
                        disabled={cardIndex >= flashcards.length - 1}
                        onClick={() => {
                          setFlipped(false);
                          setCardIndex((i) => Math.min(flashcards.length - 1, i + 1));
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                      >
                        <span>Next</span>
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">No flashcards available for this topic.</p>
                )}
              </div>
            )}

            {academicTab === 'quiz' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Test your recall with instant feedback
                  </p>
                  <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    Score: {correctQuizCount} / {quizQuestions.length}
                    {answeredQuizCount === quizQuestions.length ? ' (Complete)' : ''}
                  </span>
                </div>

                <div className="space-y-4">
                  {quizQuestions.map((q, qIdx) => {
                    const chosen = selectedAnswers[qIdx];
                    const hasAnswered = chosen !== undefined;
                    return (
                      <div
                        key={qIdx}
                        className="rounded-xl border border-slate-200 dark:border-slate-700/80 p-4 space-y-3"
                      >
                        <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {qIdx + 1}. {q.question}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((option, optIdx) => {
                            const isSelected = chosen === optIdx;
                            const isRight = optIdx === q.correct_index;

                            let optionStyle =
                              'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 text-slate-800 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700';

                            if (hasAnswered) {
                              if (isRight) {
                                optionStyle =
                                  'border-emerald-400 dark:border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200';
                              } else if (isSelected) {
                                optionStyle =
                                  'border-rose-400 dark:border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200';
                              } else {
                                optionStyle =
                                  'border-slate-200 dark:border-slate-800 opacity-60 text-slate-500';
                              }
                            }

                            return (
                              <button
                                key={optIdx}
                                type="button"
                                disabled={hasAnswered}
                                onClick={() =>
                                  setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                                }
                                className={`rounded-lg border px-3.5 py-2.5 text-left text-xs sm:text-sm transition-colors ${optionStyle}`}
                              >
                                {option}
                              </button>
                            );
                          })}
                        </div>
                        {hasAnswered && (
                          <p
                            className={`text-xs ${
                              chosen === q.correct_index
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {chosen === q.correct_index ? 'Correct — ' : 'Not quite — '}
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {!isAcademic && campus && (
          <>
            {campusTab === 'steps' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Recommended campus escalation path with estimated turnaround times
                  </p>
                  {problem.status === 'SENT' && (
                    <button
                      type="button"
                      disabled={isGeneratingFollowup}
                      onClick={() => onGenerateFollowup(problem)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 transition-colors disabled:opacity-50"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>
                        {isGeneratingFollowup
                          ? 'Drafting Follow-up...'
                          : 'Generate Follow-up Email'}
                      </span>
                    </button>
                  )}
                </div>

                <ol className="space-y-3">
                  {campus.action_steps.map((step) => (
                    <li
                      key={step.step_number}
                      className="flex items-start gap-4 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 p-4"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-950/70 font-mono text-xs font-bold text-amber-800 dark:text-amber-300 tabular-nums">
                        0{step.step_number}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {step.authority}
                          </h3>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                            Est. {step.estimated_time}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                          {step.action}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {campusTab === 'email' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Suggested Recipient(s)
                    </label>
                    <input
                      type="text"
                      value={editableDraft.recipient_suggestion}
                      onChange={(e) =>
                        setEditableDraft({
                          ...editableDraft,
                          recipient_suggestion: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Subject Line
                    </label>
                    <input
                      type="text"
                      value={editableDraft.subject}
                      onChange={(e) =>
                        setEditableDraft({ ...editableDraft, subject: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Email Body (Live Editable)
                  </label>
                  <textarea
                    rows={8}
                    value={editableDraft.body}
                    onChange={(e) => setEditableDraft({ ...editableDraft, body: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        'email',
                        `To: ${editableDraft.recipient_suggestion}\nSubject: ${editableDraft.subject}\n\n${editableDraft.body}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    {copiedKey === 'email' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedKey === 'email' ? 'Email Copied' : 'Copy Email'}</span>
                  </button>

                  <a
                    href={mailtoHref}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open in Mail</span>
                  </a>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Action Bar & Trust Signals */}
      <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 px-5 sm:px-6 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copyText('full', fullCopyPayload)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedKey === 'full' ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedKey === 'full' ? 'Copied' : 'Copy'}</span>
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => copyText('wa', whatsappText)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Share2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{copiedKey === 'wa' ? 'Summary Copied' : 'WhatsApp Share'}</span>
            </a>

            <button
              type="button"
              onClick={() => exportSolutionToPdf(problem)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download PDF</span>
            </button>
          </div>

          {isAcademic && (
            <button
              type="button"
              disabled={isSimplifying}
              onClick={() => onSimplify(problem)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 px-3.5 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>{isSimplifying ? 'Simplifying...' : 'Still Stuck? Explain Simpler'}</span>
            </button>
          )}
        </div>

        {/* Collapsible Trust Signal */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowReasoning((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            {showReasoning ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            <span>How this solution was generated</span>
          </button>

          {showReasoning && (
            <div className="mt-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/60 p-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <p>{problem.structured_solution.reasoning_summary}</p>
              <p className="text-slate-400">
                Engine:{' '}
                {problem.structured_solution.generation_mode === 'gemini'
                  ? 'Gemini Multimodal Structured Engine'
                  : 'Local Demo Fallback Mode (Configure GEMINI_API_KEY for live model responses)'}
              </p>
            </div>
          )}

          <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
            Verify exam formulas against your official course syllabus and double-check campus recipient addresses before sending.
          </p>
        </div>
      </div>
    </section>
  );
}
