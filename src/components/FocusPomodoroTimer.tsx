import { Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface FocusPomodoroTimerProps {
  onClose: () => void;
}

const DEFAULT_SECONDS = 25 * 60;

export function FocusPomodoroTimer({ onClose }: FocusPomodoroTimerProps) {
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_SECONDS);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const progressPct = Math.round(((DEFAULT_SECONDS - secondsLeft) / DEFAULT_SECONDS) * 100);

  return (
    <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/70 dark:bg-slate-900 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Timer className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            25-Min Focus Session
          </h4>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-white dark:hover:bg-slate-800 transition-colors"
          aria-label="Exit Focus Mode"
        >
          <X className="h-3.5 w-3.5" />
          <span>Exit</span>
        </button>
      </div>

      <div className="text-center py-3">
        <div className="font-mono text-4xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
          {mins}:{secs}
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {secondsLeft === 0
            ? 'Session complete. Take a 5-minute break.'
            : running
              ? 'Deep work active — check off tasks as you finish.'
              : 'Timer paused'}
        </p>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className="h-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
        >
          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{running ? 'Pause' : 'Resume'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setSecondsLeft(DEFAULT_SECONDS);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}
