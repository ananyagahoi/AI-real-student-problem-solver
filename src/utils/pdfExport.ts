import { jsPDF } from 'jspdf';
import type {
  AcademicStructuredSolution,
  CampusStructuredSolution,
  ProblemRecord,
} from '../types';

export function exportSolutionToPdf(problem: ProblemRecord): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > doc.internal.pageSize.getHeight() - 48) {
      doc.addPage();
      y = 52;
    }
  };

  const writeWrapped = (text: string, fontSize = 11, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(fontSize + 6);
      doc.text(line, margin, y);
      y += fontSize + 5;
    }
    y += 4;
  };

  writeWrapped('SolveSphere AI — Student Solution Brief', 10, true);
  writeWrapped(problem.normalized_topic, 17, true);
  writeWrapped(
    `Category: ${problem.category === 'ACADEMIC_PROBLEMS' ? 'Academic' : 'Campus'} · Mode: ${problem.urgency_mode} · Created: ${new Date(problem.created_at).toLocaleString()}`,
    9,
    false
  );
  y += 6;

  writeWrapped('Problem Statement', 12, true);
  writeWrapped(problem.description, 10.5, false);
  y += 6;

  if (problem.category === 'ACADEMIC_PROBLEMS') {
    const acad = problem.structured_solution as AcademicStructuredSolution;
    writeWrapped('Solution Breakdown', 12, true);
    writeWrapped(acad.solution_markdown.replace(/[#*`]/g, ''), 10.5, false);
    y += 6;

    if (acad.study_checklist?.length) {
      writeWrapped('Study Checklist', 12, true);
      for (const item of acad.study_checklist) {
        const done = problem.checklist_progress?.[item.id] ?? item.completed;
        writeWrapped(`[${done ? 'x' : ' '}] ${item.task}`, 10.5, false);
      }
      y += 6;
    }

    if (acad.flashcards?.length) {
      writeWrapped('Key Flashcards', 12, true);
      acad.flashcards.forEach((card, i) => {
        writeWrapped(`Q${i + 1}: ${card.front}`, 10.5, true);
        writeWrapped(`A${i + 1}: ${card.back}`, 10.5, false);
      });
    }
  } else {
    const campus = problem.structured_solution as CampusStructuredSolution;
    writeWrapped('Action & Escalation Steps', 12, true);
    for (const step of campus.action_steps) {
      writeWrapped(
        `${step.step_number}. ${step.authority} (${step.estimated_time}) — ${step.action}`,
        10.5,
        false
      );
    }
    y += 6;
    writeWrapped('Email Draft', 12, true);
    writeWrapped(`To: ${campus.email_draft.recipient_suggestion}`, 10.5, false);
    writeWrapped(`Subject: ${campus.email_draft.subject}`, 10.5, true);
    writeWrapped(campus.email_draft.body, 10.5, false);
  }

  const slug = problem.normalized_topic
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  doc.save(`solvesphere-${slug || 'solution'}.pdf`);
}
