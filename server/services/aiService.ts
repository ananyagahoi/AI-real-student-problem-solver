import { GoogleGenAI, Type, type Schema } from '@google/genai';
import type {
  AcademicStructuredSolution,
  CampusStructuredSolution,
  PreferredLanguage,
  ProblemCategory,
  StudentContext,
  StructuredSolution,
  UrgencyMode,
} from '../types.ts';
import {
  academicSolutionOutputSchema,
  campusSolutionOutputSchema,
} from '../validation/schemas.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY || process.env.LLM_API_KEY;
  if (!key) return null;
  const trimmed = key.trim();
  if (!trimmed || trimmed === 'MY_GEMINI_API_KEY' || trimmed === 'MY_LLM_API_KEY') {
    return null;
  }
  return trimmed;
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const academicResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    normalized_topic: {
      type: Type.STRING,
      description: 'Short 3-6 word normalized topic title suitable for analytics and history.',
    },
    solution_markdown: {
      type: Type.STRING,
      description:
        'Well-structured Markdown explanation tailored to urgency mode and student branch/semester. Include jargon terms naturally so they match jargon_glossary.',
    },
    jargon_glossary: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          explanation: { type: Type.STRING },
        },
        required: ['term', 'explanation'],
      },
    },
    study_checklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          task: { type: Type.STRING },
          completed: { type: Type.BOOLEAN },
        },
        required: ['id', 'task', 'completed'],
      },
    },
    flashcards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          front: { type: Type.STRING },
          back: { type: Type.STRING },
        },
        required: ['front', 'back'],
      },
    },
    quiz: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          correct_index: { type: Type.INTEGER },
          explanation: { type: Type.STRING },
        },
        required: ['question', 'options', 'correct_index', 'explanation'],
      },
    },
    whatsapp_summary: {
      type: Type.STRING,
      description: 'Compact WhatsApp shareable summary using *bold* headings and bullet points.',
    },
    reasoning_summary: {
      type: Type.STRING,
      description: '1-2 sentence explanation of how this pedagogical structure was chosen.',
    },
  },
  required: [
    'normalized_topic',
    'solution_markdown',
    'jargon_glossary',
    'study_checklist',
    'flashcards',
    'quiz',
    'whatsapp_summary',
    'reasoning_summary',
  ],
  propertyOrdering: [
    'normalized_topic',
    'solution_markdown',
    'jargon_glossary',
    'study_checklist',
    'flashcards',
    'quiz',
    'whatsapp_summary',
    'reasoning_summary',
  ],
};

const campusResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    normalized_topic: {
      type: Type.STRING,
      description: 'Short 3-6 word normalized campus issue title.',
    },
    reasoning_summary: {
      type: Type.STRING,
      description: '1-2 sentence explanation of the escalation path chosen.',
    },
    email_draft: {
      type: Type.OBJECT,
      properties: {
        subject: { type: Type.STRING },
        recipient_suggestion: { type: Type.STRING },
        body: { type: Type.STRING },
      },
      required: ['subject', 'recipient_suggestion', 'body'],
    },
    action_steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          step_number: { type: Type.INTEGER },
          authority: { type: Type.STRING },
          action: { type: Type.STRING },
          estimated_time: { type: Type.STRING },
        },
        required: ['step_number', 'authority', 'action', 'estimated_time'],
      },
    },
    whatsapp_summary: {
      type: Type.STRING,
      description: 'Compact WhatsApp shareable summary using *bold* headings and bullet points.',
    },
  },
  required: [
    'normalized_topic',
    'reasoning_summary',
    'email_draft',
    'action_steps',
    'whatsapp_summary',
  ],
  propertyOrdering: [
    'normalized_topic',
    'reasoning_summary',
    'email_draft',
    'action_steps',
    'whatsapp_summary',
  ],
};

function languageInstruction(lang: PreferredLanguage): string {
  switch (lang) {
    case 'HI':
      return 'Write all user-facing prose, explanations, checklists, flashcards, quiz questions, and email drafts in clear Hindi (Devanagari script) while preserving standard technical terms in parentheses.';
    case 'HINGLISH':
      return 'Write user-facing explanations in friendly, natural Hinglish (Roman Hindi mixed with English technical terms as spoken by Indian university students). Keep formal campus email drafts polite and clear.';
    default:
      return 'Write all output in crisp, clear academic or professional English.';
  }
}

function urgencyInstruction(mode: UrgencyMode, category: ProblemCategory): string {
  if (mode === 'PANIC_MODE') {
    return category === 'ACADEMIC_PROBLEMS'
      ? 'URGENCY: PANIC MODE (Exam Tomorrow). Prioritize high-yield formulas, memory mnemonics, common exam traps, and rapid 15-minute mastery steps.'
      : 'URGENCY: HIGH PRIORITY. Emphasize immediate escalation contacts and same-day workaround steps.';
  }
  if (mode === 'DEEP_DIVE') {
    return 'URGENCY: DEEP DIVE. Provide thorough first-principles intuition, edge cases, worked examples, and conceptual connections.';
  }
  return 'URGENCY: QUICK FIX. Be direct, practical, and action-oriented with minimal fluff.';
}

/**
 * Extracts decoded string content incrementally from a partial JSON stream for a given key.
 */
function extractPartialJsonStringField(jsonBuffer: string, fieldName: string): string {
  const keyPattern = `"${fieldName}"`;
  const keyIdx = jsonBuffer.indexOf(keyPattern);
  if (keyIdx === -1) return '';

  const colonIdx = jsonBuffer.indexOf(':', keyIdx + keyPattern.length);
  if (colonIdx === -1) return '';

  let startQuote = -1;
  for (let i = colonIdx + 1; i < jsonBuffer.length; i++) {
    const ch = jsonBuffer[i];
    if (ch === ' ' || ch === '\n' || ch === '\r' || ch === '\t') continue;
    if (ch === '"') {
      startQuote = i;
    }
    break;
  }
  if (startQuote === -1) return '';

  let result = '';
  let i = startQuote + 1;
  while (i < jsonBuffer.length) {
    const ch = jsonBuffer[i];
    if (ch === '"') {
      break;
    }
    if (ch === '\\') {
      if (i + 1 >= jsonBuffer.length) break;
      const next = jsonBuffer[i + 1];
      if (next === 'n') {
        result += '\n';
        i += 2;
      } else if (next === 'r') {
        i += 2;
      } else if (next === 't') {
        result += '\t';
        i += 2;
      } else if (next === '"' || next === '\\' || next === '/') {
        result += next;
        i += 2;
      } else if (next === 'u' && i + 5 < jsonBuffer.length) {
        const hex = jsonBuffer.slice(i + 2, i + 6);
        const code = parseInt(hex, 16);
        if (!Number.isNaN(code)) {
          result += String.fromCharCode(code);
        }
        i += 6;
      } else {
        i += 2;
      }
    } else {
      result += ch;
      i += 1;
    }
  }
  return result;
}

function buildDemoFallbackAcademic(
  description: string,
  urgency: UrgencyMode,
  language: PreferredLanguage,
  ctx: StudentContext,
  hasImage: boolean
): AcademicStructuredSolution {
  const topicWords = description
    .replace(/[^\w\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 5)
    .join(' ');
  const topic = topicWords ? `${topicWords}` : `${ctx.branch} Concept Breakdown`;

  const imageNote = hasImage
    ? '\n\n> **Image Context Noted:** Reviewed your uploaded problem snapshot alongside your query.'
    : '';

  const headerPrefix =
    language === 'HI'
      ? `### मुख्य अवधारणा (${ctx.branch} · ${ctx.semester})`
      : language === 'HINGLISH'
        ? `### Core Concept Samajhte Hain (${ctx.branch} · ${ctx.semester})`
        : `### Core Concept Breakdown (${ctx.branch} · ${ctx.semester})`;

  const panicNote =
    urgency === 'PANIC_MODE'
      ? language === 'HINGLISH'
        ? '\n\n**Exam Tomorrow Fast-Track:** Sirf high-weightage definitions, exact formulas, aur 2 guaranteed numericals par focus karo.'
        : '\n\n**Exam Tomorrow Fast-Track:** Focus strictly on high-yield definitions, key invariants, and the 3-step problem-solving pattern below.'
      : '';

  const bodyText =
    language === 'HI'
      ? `${headerPrefix}\n\nआपके प्रश्न **"${description.slice(0, 140)}"** को आसान चरणों में समझते हैं:${panicNote}${imageNote}\n\n1. **मूल सिद्धांत (First Principles):** किसी भी जटिल समस्या को पहले छोटे **Subproblems** और **Base Case** में तोड़ें।\n2. **मुख्य सूत्र / पैटर्न (Core Pattern):** हमेशा **Input Constraints** और **Boundary Conditions** की जाँच करें ताकि **Edge Cases** छूटें नहीं।\n3. **परीक्षा टिप:** उत्तर लिखते समय एक छोटा ड्राई-रन उदाहरण ज़रूर दिखाएँ।`
      : language === 'HINGLISH'
        ? `${headerPrefix}\n\nTumhare question **"${description.slice(0, 140)}"** ko step-by-step crystal clear karte hain:${panicNote}${imageNote}\n\n1. **First Principles:** Sabse pehle problem ko chhote **Subproblems** aur ek clear **Base Case** mein break karo.\n2. **Core Mechanism:** Har step par **Time Complexity** aur **Boundary Conditions** verify karo taaki **Edge Cases** miss na hon.\n3. **Exam Scoring Tip:** Answer sheet mein ek neat dry-run table zaroor draw karo—examiners full marks dete hain.`
        : `${headerPrefix}\n\nLet’s break down **"${description.slice(0, 140)}"** into a clear, exam-ready mental model:${panicNote}${imageNote}\n\n1. **First Principles:** Start by isolating the **Base Case** and identifying how larger **Subproblems** reduce toward it.\n2. **Core Mechanism:** Check **Boundary Conditions** and **Time Complexity** early so you never get caught by tricky **Edge Cases**.\n3. **Worked Dry-Run Strategy:** Write down a tiny 3-element example, trace each state transition explicitly, and verify your invariant holds at every step.`;

  return {
    normalized_topic: topic,
    solution_markdown: bodyText,
    jargon_glossary: [
      {
        term: 'Base Case',
        explanation: 'The simplest input condition where an answer is known immediately without further breakdown.',
      },
      {
        term: 'Subproblems',
        explanation: 'Smaller, self-similar versions of the main problem that combine to build the final result.',
      },
      {
        term: 'Boundary Conditions',
        explanation: 'Minimum or maximum valid input limits (like empty lists or zero values) where bugs often hide.',
      },
      {
        term: 'Time Complexity',
        explanation: 'How the number of operations grows as the input size n increases.',
      },
    ],
    study_checklist: [
      { id: 'step-1', task: 'Write the core definition and base case in your own words', completed: false },
      { id: 'step-2', task: 'Trace one small 3-step example by hand on paper', completed: false },
      { id: 'step-3', task: 'Test two edge cases (empty input and max constraint)', completed: false },
      { id: 'step-4', task: 'Complete the 3-question self-check quiz without looking back', completed: false },
    ],
    flashcards: [
      {
        front: 'Why verify Boundary Conditions before writing full steps?',
        back: 'Most exam deductions and runtime bugs happen at minimum/maximum input limits like 0, 1, or empty states.',
      },
      {
        front: 'What makes a Subproblem decomposition valid?',
        back: 'Each step must strictly shrink toward the Base Case without circular dependencies.',
      },
      {
        front: 'Best 2-minute check before submitting an exam answer?',
        back: 'Dry-run your final logic on a 3-element test case and verify units or complexity.',
      },
    ],
    quiz: [
      {
        question: 'Which step should you verify first when tracing an unfamiliar problem?',
        options: [
          'The Base Case and Boundary Conditions',
          'Only the final formatting',
          'Random middle values',
          'Skipping constraints',
        ],
        correct_index: 0,
        explanation: 'Anchoring the base case and boundaries prevents infinite loops and off-by-one errors.',
      },
      {
        question: 'Why include a small dry-run table in university exam answers?',
        options: [
          'It proves your step-by-step transition works and earns partial/full credit',
          'It replaces the need for any explanation',
          'It increases time complexity',
          'It hides missing steps',
        ],
        correct_index: 0,
        explanation: 'A concise dry-run demonstrates clear conceptual mastery to evaluators.',
      },
      {
        question: 'When time is limited (Panic Mode), what yields the highest score?',
        options: [
          'Core invariants + 1 clean worked example + complexity summary',
          'Re-reading the entire textbook chapter from page 1',
          'Memorizing without understanding inputs',
          'Ignoring edge cases completely',
        ],
        correct_index: 0,
        explanation: 'High-yield invariants paired with a concrete worked trace cover the rubric efficiently.',
      },
    ],
    whatsapp_summary: `*${topic}*\n- Anchor Base Case & Boundary Conditions first\n- Break logic into smaller Subproblems\n- Always include a 3-step dry-run in exams`,
    reasoning_summary:
      'Generated in local Demo Fallback Mode (no GEMINI_API_KEY configured). Structured with active recall flashcards, jargon tooltips, and checklist steps.',
    generation_mode: 'demo_fallback',
  };
}

function buildDemoFallbackCampus(
  description: string,
  language: PreferredLanguage,
  ctx: StudentContext
): CampusStructuredSolution {
  const topicWords = description
    .replace(/[^\w\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 5)
    .join(' ');
  const topic = topicWords || `${ctx.hostel_block} Campus Resolution`;
  const rollText = ctx.roll_no ? ` (Roll No: ${ctx.roll_no})` : '';

  const subject = `Action Request: ${topic} — ${ctx.hostel_block}`;
  const body =
    language === 'HI'
      ? `सेवा में,\nसंबंधित अधिकारी / वार्डन (${ctx.hostel_block}),\n\nमैं ${ctx.branch} (${ctx.semester})${rollText} का छात्र हूँ। मैं आपका ध्यान इस समस्या की ओर आकर्षित करना चाहता हूँ:\n"${description}"\n\nकृपया इस विषय पर शीघ्र आवश्यक कार्रवाई करने की कृपा करें ताकि छात्रों की पढ़ाई प्रभावित न हो।\n\nधन्यवाद,\nछात्र प्रतिनिधि, ${ctx.hostel_block}`
      : `Dear Sir/Madam,\n\nI am a ${ctx.branch} (${ctx.semester}) student${rollText} residing in ${ctx.hostel_block}. I am writing to request timely assistance regarding the following campus issue:\n\n"${description}"\n\nThis is impacting daily student routine and coursework. We would be grateful if the concerned team could inspect and resolve this at the earliest.\n\nThank you for your support.\n\nSincerely,\nStudent Resident\n${ctx.branch} · ${ctx.semester} · ${ctx.hostel_block}${rollText}`;

  return {
    normalized_topic: topic,
    action_steps: [
      {
        step_number: 1,
        authority: `${ctx.hostel_block} Caretaker / Helpdesk`,
        action: 'Log the complaint at the block register or campus grievance portal and note your ticket ID.',
        estimated_time: '2-6 hours',
      },
      {
        step_number: 2,
        authority: 'Hostel Warden / Department Coordinator',
        action: 'Send the drafted email below with your ticket ID and any supporting photo attached.',
        estimated_time: '24 hours',
      },
      {
        step_number: 3,
        authority: 'Office of Dean Student Welfare',
        action: 'Escalate politely with ticket reference if unresolved after 48 hours.',
        estimated_time: '48-72 hours',
      },
    ],
    email_draft: {
      subject,
      recipient_suggestion: 'warden@university.edu, student.welfare@university.edu',
      body,
    },
    whatsapp_summary: `*${topic}*\n- Step 1: Log ticket at ${ctx.hostel_block} desk\n- Step 2: Email Warden with ticket ID\n- Step 3: Escalate to Student Welfare if >48h`,
    reasoning_summary:
      'Generated in local Demo Fallback Mode (no GEMINI_API_KEY configured). Pre-filled with your Student Context Pill details and standard university escalation hierarchy.',
    generation_mode: 'demo_fallback',
  };
}

function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const outer = JSON.parse(raw);
    const innerRaw = outer?.error?.message;
    if (typeof innerRaw === 'string') {
      try {
        const inner = JSON.parse(innerRaw);
        if (inner?.error?.message) return inner.error.message;
      } catch {
        return innerRaw;
      }
    }
    if (outer?.error?.message) return outer.error.message;
  } catch {
    // not JSON
  }
  return raw || 'AI generation failed. Please try again.';
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('500') || msg.includes('ECONNRESET');
}

async function withRetry<T>(operation: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableError(err)) {
        const delayMs = 700 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      throw new Error(formatGeminiError(err));
    }
  }
  throw new Error(formatGeminiError(lastError));
}

export async function streamSolveProblem(params: {
  category: ProblemCategory;
  urgency_mode: UrgencyMode;
  language: PreferredLanguage;
  description: string;
  context: StudentContext;
  image?: { buffer: Buffer; mimeType: string };
  onDelta: (chunk: string) => void;
}): Promise<StructuredSolution> {
  const apiKey = getConfiguredApiKey();
  const { category, urgency_mode, language, description, context, image, onDelta } = params;

  if (!apiKey) {
    const fallback =
      category === 'ACADEMIC_PROBLEMS'
        ? buildDemoFallbackAcademic(description, urgency_mode, language, context, Boolean(image))
        : buildDemoFallbackCampus(description, language, context);

    const textToStream =
      category === 'ACADEMIC_PROBLEMS'
        ? (fallback as AcademicStructuredSolution).solution_markdown
        : `${fallback.reasoning_summary}\n\n${(fallback as CampusStructuredSolution).email_draft.body}`;

    const words = textToStream.split(/(\s+)/);
    for (let i = 0; i < words.length; i += 3) {
      const piece = words.slice(i, i + 3).join('');
      onDelta(piece);
      await new Promise((r) => setTimeout(r, 18));
    }
    return fallback;
  }

  const ai = createGeminiClient(apiKey);
  const systemInstruction = [
    'You are SolveSphere AI, a calm, accurate, university-grade student problem-solving assistant.',
    languageInstruction(language),
    urgencyInstruction(urgency_mode, category),
    `Student Profile Context: Branch=${context.branch}, Semester=${context.semester}, Hostel=${context.hostel_block}, RollNo=${context.roll_no || 'Not provided'}.`,
    category === 'ACADEMIC_PROBLEMS'
      ? 'Personalize academic examples to the student branch/semester when relevant. Ensure every term in jargon_glossary appears verbatim in solution_markdown so the UI can highlight them cleanly. Provide 3-4 checklist items, 3 flashcards, and 3 crisp MCQ quiz questions.'
      : 'Provide realistic, constructive campus escalation steps with reasonable turnaround times, and pre-fill the email draft politely with the student context.',
  ].join('\n');

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (image) {
    parts.push({
      inlineData: {
        mimeType: image.mimeType,
        data: image.buffer.toString('base64'),
      },
    });
  }
  parts.push({
    text: `Category: ${category}\nUrgency: ${urgency_mode}\nStudent Problem:\n${description}`,
  });

  const schema = category === 'ACADEMIC_PROBLEMS' ? academicResponseSchema : campusResponseSchema;
  const streamTargetField = category === 'ACADEMIC_PROBLEMS' ? 'solution_markdown' : 'reasoning_summary';

  return withRetry(async () => {
    const stream = await ai.models.generateContentStream({
      model: GEMINI_MODEL,
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    });

    let rawBuffer = '';
    let emittedLength = 0;

    for await (const chunk of stream) {
      const textChunk = chunk.text || '';
      rawBuffer += textChunk;

      const extracted = extractPartialJsonStringField(rawBuffer, streamTargetField);
      if (extracted.length > emittedLength) {
        onDelta(extracted.slice(emittedLength));
        emittedLength = extracted.length;
      }
    }

    const parsedJson = JSON.parse(rawBuffer.trim());
    if (category === 'ACADEMIC_PROBLEMS') {
      const validated = academicSolutionOutputSchema.parse(parsedJson);
      return {
        ...validated,
        generation_mode: 'gemini',
      };
    }
    const validated = campusSolutionOutputSchema.parse(parsedJson);
    return {
      ...validated,
      generation_mode: 'gemini',
    };
  });
}

export async function simplifyAcademicSolution(params: {
  description: string;
  currentMarkdown: string;
  language: PreferredLanguage;
  context: StudentContext;
}): Promise<{ simplified_markdown: string; analogy_title: string; generation_mode: 'gemini' | 'demo_fallback' }> {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) {
    const title =
      params.language === 'HI'
        ? 'आसान रोज़मर्रा का उदाहरण'
        : params.language === 'HINGLISH'
          ? 'Real-Life Desi Analogy'
          : 'Everyday Analogy Breakdown';
    const simplified_markdown =
      params.language === 'HI'
        ? `### ${title}\n\nइसे एक **रेलवे टिकट बुकिंग काउंटर** की तरह समझिए:\n- हर व्यक्ति एक काम (**Process**) है और टिकट खिड़की एक संसाधन (**Resource**) है।\n- नियम बस इतना है कि छोटे चरण को पहले पूरा करो, बड़े सवाल अपने-आप सुलझ जाएंगे।`
        : params.language === 'HINGLISH'
          ? `### ${title}\n\nIsko ek **Hostel Mess Queue** ki tarah samjho:\n- Har plate lene wala student ek step hai aur counter ek resource hai.\n- Pehle sabse chhota base case solve karo, baaki poora answer automatically chain ho jaata hai—bilkul dominoes girne ki tarah.`
          : `### ${title}\n\nImagine organizing books on a single narrow desk:\n- **The Core Idea:** Instead of lifting the entire stack at once, you move one book at a time until the base shelf is clear.\n- **Why It Works:** Every step follows the exact same tiny rule, so once the smallest case works, the whole problem falls into place cleanly.`;

    return { simplified_markdown, analogy_title: title, generation_mode: 'demo_fallback' };
  }

  const ai = createGeminiClient(apiKey);
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Original question: ${params.description}\n\nPrevious explanation:\n${params.currentMarkdown}\n\nRewrite this using one vivid, beginner-friendly everyday analogy that a ${params.context.branch} (${params.context.semester}) student can grasp in 60 seconds.`,
      config: {
        systemInstruction: `You are a patient peer tutor. ${languageInstruction(params.language)}`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            analogy_title: { type: Type.STRING },
            simplified_markdown: { type: Type.STRING },
          },
          required: ['analogy_title', 'simplified_markdown'],
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    return {
      analogy_title: parsed.analogy_title || 'Simpler Analogy',
      simplified_markdown: parsed.simplified_markdown || params.currentMarkdown,
      generation_mode: 'gemini',
    };
  });
}

export async function draftFollowupEmail(params: {
  topic: string;
  originalDescription: string;
  previousSubject: string;
  recipientSuggestion: string;
  context: StudentContext;
  language: PreferredLanguage;
  customNote?: string;
}): Promise<{ subject: string; recipient_suggestion: string; body: string; generation_mode: 'gemini' | 'demo_fallback' }> {
  const apiKey = getConfiguredApiKey();
  const rollInfo = params.context.roll_no ? ` (Roll No: ${params.context.roll_no})` : '';

  if (!apiKey) {
    return {
      subject: `Follow-up: ${params.previousSubject}`,
      recipient_suggestion: params.recipientSuggestion,
      body: `Dear Sir/Madam,\n\nI am writing to politely follow up on my earlier request regarding "${params.topic}" (${params.context.hostel_block}). As the issue remains unresolved${params.customNote ? ` (${params.customNote})` : ''}, could you please share an update or estimated resolution timeline?\n\nThank you for your time and assistance.\n\nSincerely,\nStudent Resident\n${params.context.branch} · ${params.context.semester} · ${params.context.hostel_block}${rollInfo}`,
      generation_mode: 'demo_fallback',
    };
  }

  const ai = createGeminiClient(apiKey);
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Original Issue: ${params.originalDescription}\nPrevious Subject: ${params.previousSubject}\nRecipient: ${params.recipientSuggestion}\nStudent Context: ${params.context.branch}, ${params.context.semester}, ${params.context.hostel_block}${rollInfo}\nExtra Note: ${params.customNote || 'None'}\n\nDraft a polite yet firm follow-up reminder email.`,
      config: {
        systemInstruction: `You draft concise, respectful university follow-up emails. ${languageInstruction(params.language)}`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            recipient_suggestion: { type: Type.STRING },
            body: { type: Type.STRING },
          },
          required: ['subject', 'recipient_suggestion', 'body'],
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    return {
      subject: parsed.subject || `Follow-up: ${params.previousSubject}`,
      recipient_suggestion: parsed.recipient_suggestion || params.recipientSuggestion,
      body: parsed.body || '',
      generation_mode: 'gemini',
    };
  });
}
