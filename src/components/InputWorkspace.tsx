import {
  AlertTriangle,
  BookOpen,
  Building2,
  Flame,
  ImagePlus,
  Mic,
  MicOff,
  Send,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ProblemCategory, TrendingTopicItem, UrgencyMode } from '../types';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const STARTER_PROMPTS: Record<ProblemCategory, string[]> = {
  ACADEMIC_PROBLEMS: [
    'Explain Banker’s Algorithm and Deadlock prevention for my OS exam tomorrow',
    'Break down Dynamic Programming Memoization vs Tabulation with an example',
    'How do B+ Trees maintain balanced height during insertion splits?',
    'Explain Fourier Transform intuition and when to apply it in signals',
  ],
  CAMPUS_MAIN_ISSUES: [
    'Hostel Block Wi-Fi drops every evening during online lab quizzes',
    'Mess dinner closes before our 8:45 PM lab ends—need late meal tokens',
    'Broken water cooler and electrical socket in our hostel wing corridor',
    'Library AC outage and exam-week seating shortage on the 2nd floor',
  ],
};

interface InputWorkspaceProps {
  category: ProblemCategory;
  onCategoryChange: (cat: ProblemCategory) => void;
  urgencyMode: UrgencyMode;
  onUrgencyChange: (mode: UrgencyMode) => void;
  description: string;
  onDescriptionChange: (text: string) => void;
  imageFile: File | null;
  onImageChange: (file: File | null) => void;
  trendingTopics: TrendingTopicItem[];
  isSubmitting: boolean;
  errorMessage: string | null;
  onSubmit: () => void;
}

export function InputWorkspace({
  category,
  onCategoryChange,
  urgencyMode,
  onUrgencyChange,
  description,
  onDescriptionChange,
  imageFile,
  onImageChange,
  trendingTopics,
  isSubmitting,
  errorMessage,
  onSubmit,
}: InputWorkspaceProps) {
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!imageFile) {
      setImagePreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setUploadError('Please upload a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Image must be 5MB or smaller.');
      return;
    }
    onImageChange(file);
  };

  const toggleSpeech = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setUploadError('Voice dictation is not supported in this browser. Please type your problem.');
      return;
    }

    setUploadError(null);
    const recognition = new SpeechRec();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-IN';
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript || '';
      if (transcript) {
        onDescriptionChange(description ? `${description.trim()} ${transcript}` : transcript);
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
    };
    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isSubmitting) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className="space-y-6">
      {/* Trending on Campus Bento */}
      {trendingTopics.length > 0 && (
        <section
          aria-label="Trending on Campus"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-4 mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Trending on Campus This Week
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Anonymized weekly queries
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {trendingTopics.map((item) => {
              const isAcademic = item.category === 'ACADEMIC_PROBLEMS';
              return (
                <button
                  key={item.topic}
                  type="button"
                  onClick={() => {
                    onCategoryChange(item.category);
                    onDescriptionChange(item.sample_prompt);
                  }}
                  className="group flex flex-col items-start justify-between rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/50 p-3 text-left hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-white dark:hover:bg-slate-800 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <div className="flex items-center gap-1.5 text-xs">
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
                      {item.count} {item.count === 1 ? 'query' : 'queries'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 line-clamp-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">
                    {item.topic}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Step-by-Step Solver Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 sm:p-6 space-y-6">
        {/* Step 1: Visual Category Cards */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              1. Choose Problem Category
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => onCategoryChange('CAMPUS_MAIN_ISSUES')}
              className={`group relative flex items-start gap-4 rounded-xl border p-4 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                category === 'CAMPUS_MAIN_ISSUES'
                  ? 'border-amber-400 dark:border-amber-500/80 bg-amber-50/70 dark:bg-amber-950/25 shadow-sm'
                  : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/40 dark:bg-slate-900/40 hover:border-amber-300 dark:hover:border-amber-700'
              }`}
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  category === 'CAMPUS_MAIN_ISSUES'
                    ? 'bg-amber-500 text-white'
                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                }`}
              >
                <Building2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Campus / Main Issues
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Hostel maintenance, mess timing, Wi-Fi outages, transport, or admin escalation with ready email drafts.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onCategoryChange('ACADEMIC_PROBLEMS')}
              className={`group relative flex items-start gap-4 rounded-xl border p-4 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                category === 'ACADEMIC_PROBLEMS'
                  ? 'border-indigo-500 dark:border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/30 shadow-sm'
                  : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/40 dark:bg-slate-900/40 hover:border-indigo-300 dark:hover:border-indigo-700'
              }`}
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  category === 'ACADEMIC_PROBLEMS'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400'
                }`}
              >
                <BookOpen className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Academic Problems
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Exam prep, tough concepts, numericals, study checklists, interactive flashcards, and quick quizzes.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Step 2: Urgency & Mode Selector */}
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            2. Select Urgency & Depth
          </h2>
          <div
            role="radiogroup"
            aria-label="Urgency and Depth Mode"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl bg-slate-100 dark:bg-slate-900/80 p-1.5"
          >
            {(
              [
                {
                  id: 'PANIC_MODE' as const,
                  label: 'Panic Mode (Exam Tomorrow)',
                  icon: Flame,
                },
                {
                  id: 'DEEP_DIVE' as const,
                  label: 'Deep Dive',
                  icon: BookOpen,
                },
                {
                  id: 'QUICK_FIX' as const,
                  label: 'Quick Fix (Campus)',
                  icon: Zap,
                },
              ]
            ).map((opt) => {
              const Icon = opt.icon;
              const active = urgencyMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onUrgencyChange(opt.id)}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs sm:text-sm font-medium transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? opt.id === 'PANIC_MODE'
                          ? 'text-rose-500'
                          : opt.id === 'QUICK_FIX'
                            ? 'text-amber-500'
                            : 'text-indigo-600 dark:text-indigo-400'
                        : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 3: Multimodal Input & Starter Prompts */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              3. Describe the problem?
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Supports text, voice dictation, or question snapshots (JPEG/PNG/WebP up to 5MB)
            </span>
          </div>

          {/* Dynamic Quick-Start Prompt Buttons */}
          <div className="flex flex-wrap gap-2 mb-3">
            {STARTER_PROMPTS[category].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onDescriptionChange(prompt)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-white dark:hover:bg-slate-800 transition-colors text-left"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="relative rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
            <textarea
              rows={4}
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                category === 'ACADEMIC_PROBLEMS'
                  ? 'Describe the concept, exam topic, or paste a problem statement...'
                  : 'Describe the hostel, Wi-Fi, mess, or admin issue with location details...'
              }
              aria-label="Describe the problem"
              className="w-full resize-y bg-transparent px-4 pt-3.5 pb-14 text-sm sm:text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />

            {imagePreviewUrl && imageFile && (
              <div className="mx-4 mb-12 inline-flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2">
                <img
                  src={imagePreviewUrl}
                  alt="Uploaded problem preview"
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-md object-cover"
                />
                <div className="min-w-0 pr-1">
                  <p className="max-w-[180px] truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                    {imageFile.name}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {(imageFile.size / 1024).toFixed(0)} KB
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onImageChange(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
                  aria-label="Remove attached image"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="absolute bottom-2.5 right-2.5 flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileSelect}
                className="hidden"
                aria-label="Upload image snapshot"
              />
              <button
                type="button"
                onClick={toggleSpeech}
                className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isListening
                    ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
                title="Voice-to-Text Dictation"
                aria-label={isListening ? 'Stop voice dictation' : 'Start voice dictation'}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span className="hidden sm:inline">{isListening ? 'Listening...' : 'Voice'}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                title="Upload image (JPEG, PNG, WebP, max 5MB)"
                aria-label="Upload image"
              >
                <ImagePlus className="h-4 w-4" />
                <span className="hidden sm:inline">Upload Image</span>
              </button>
            </div>
          </div>

          {(uploadError || errorMessage) && (
            <div
              role="alert"
              className="mt-3 flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{uploadError || errorMessage}</span>
            </div>
          )}

          <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Press <kbd className="rounded border border-slate-300 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[11px]">Ctrl</kbd> + <kbd className="rounded border border-slate-300 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[11px]">Enter</kbd> to submit
            </p>
            <button
              type="button"
              disabled={isSubmitting || description.trim().length < 5}
              onClick={onSubmit}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-7 py-3 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              <span>{isSubmitting ? 'Solving...' : 'Find a Solution'}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
