import { X } from 'lucide-react';
import { Fragment, useState } from 'react';
import type { JargonItem } from '../types';

interface RichMarkdownWithJargonProps {
  markdown: string;
  glossary?: JargonItem[];
}

export function RichMarkdownWithJargon({
  markdown,
  glossary = [],
}: RichMarkdownWithJargonProps) {
  const [activeTerm, setActiveTerm] = useState<JargonItem | null>(null);

  const glossaryMap = new Map<string, JargonItem>();
  for (const item of glossary) {
    if (item.term.trim()) {
      glossaryMap.set(item.term.trim().toLowerCase(), item);
    }
  }

  const termsSorted = Array.from(glossaryMap.values())
    .map((g) => g.term.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const termRegex =
    termsSorted.length > 0
      ? new RegExp(`\\b(${termsSorted.map(escapeRegex).join('|')})\\b`, 'gi')
      : null;

  const renderWithJargon = (text: string, keyPrefix: string) => {
    if (!termRegex) return text;
    const parts = text.split(termRegex);
    return parts.map((part, idx) => {
      const matched = glossaryMap.get(part.toLowerCase());
      if (!matched) {
        return <Fragment key={`${keyPrefix}-${idx}`}>{part}</Fragment>;
      }
      return (
        <button
          key={`${keyPrefix}-${idx}`}
          type="button"
          onClick={() =>
            setActiveTerm((curr) =>
              curr?.term.toLowerCase() === matched.term.toLowerCase() ? null : matched
            )
          }
          className="inline border-b border-dotted border-indigo-500 dark:border-indigo-400 font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-xs px-0.5 transition-colors cursor-pointer"
          title="Click for plain-English definition"
        >
          {part}
        </button>
      );
    });
  };

  const renderInline = (line: string, keyPrefix: string) => {
    // Parse **bold** and `code` segments cleanly without raw HTML injection
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return tokens.map((token, idx) => {
      if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
        const inner = token.slice(2, -2);
        return (
          <strong
            key={`${keyPrefix}-b-${idx}`}
            className="font-semibold text-slate-900 dark:text-slate-100"
          >
            {renderWithJargon(inner, `${keyPrefix}-bi-${idx}`)}
          </strong>
        );
      }
      if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
        const inner = token.slice(1, -1);
        return (
          <code
            key={`${keyPrefix}-c-${idx}`}
            className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[13px] font-mono text-indigo-700 dark:text-indigo-300"
          >
            {inner}
          </code>
        );
      }
      return <Fragment key={`${keyPrefix}-t-${idx}`}>{renderWithJargon(token, `${keyPrefix}-ti-${idx}`)}</Fragment>;
    });
  };

  const lines = markdown.split('\n');

  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
      {activeTerm && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/40 px-4 py-3 text-sm"
        >
          <div>
            <p className="font-display font-semibold text-indigo-900 dark:text-indigo-200">
              {activeTerm.term}
            </p>
            <p className="mt-0.5 text-slate-700 dark:text-slate-300">{activeTerm.explanation}</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTerm(null)}
            className="rounded-md p-1 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60"
            aria-label="Close jargon explanation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={`sp-${idx}`} className="h-1" />;
        }
        if (line === '---') {
          return <hr key={`hr-${idx}`} className="my-4 border-slate-200 dark:border-slate-800" />;
        }
        if (line.startsWith('### ')) {
          return (
            <h3
              key={`h3-${idx}`}
              className="pt-2 font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {renderInline(line.slice(4), `h3-${idx}`)}
            </h3>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h2
              key={`h2-${idx}`}
              className="pt-2 font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              {renderInline(line.slice(3), `h2-${idx}`)}
            </h2>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <div
              key={`bq-${idx}`}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300"
            >
              {renderInline(line.slice(2), `bq-${idx}`)}
            </div>
          );
        }
        if (/^\d+\.\s+/.test(line)) {
          const match = line.match(/^(\d+\.)\s+(.*)$/);
          return (
            <div key={`ol-${idx}`} className="flex items-start gap-2.5 pl-1">
              <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 pt-1 tabular-nums shrink-0">
                {match?.[1]}
              </span>
              <div className="flex-1">{renderInline(match?.[2] || line, `ol-${idx}`)}</div>
            </div>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={`ul-${idx}`} className="flex items-start gap-2.5 pl-1.5">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" />
              <div className="flex-1">{renderInline(line.slice(2), `ul-${idx}`)}</div>
            </div>
          );
        }

        return <p key={`p-${idx}`}>{renderInline(line, `p-${idx}`)}</p>;
      })}
    </div>
  );
}
