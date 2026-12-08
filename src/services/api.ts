import type {
  CampusStatus,
  EmailDraft,
  PreferredLanguage,
  ProblemCategory,
  ProblemRecord,
  StudentContext,
  TrendingTopicItem,
  UrgencyMode,
  UserProfile,
} from '../types';

const TOKEN_STORAGE_KEY = 'solvesphere_jwt';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getStoredToken();
  const headers: Record<string, string> = { ...(extra || {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({ success: false, error: 'Invalid server response' }));
  if (!res.ok || data.success === false) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export async function registerUser(payload: {
  name: string;
  email: string;
  password: string;
  context?: StudentContext;
}): Promise<{ token: string; user: UserProfile }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: payload.name,
      email: payload.email,
      password: payload.password,
      branch: payload.context?.branch,
      semester: payload.context?.semester,
      roll_no: payload.context?.roll_no,
      hostel_block: payload.context?.hostel_block,
    }),
  });
  return parseJsonResponse<{ token: string; user: UserProfile }>(res);
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: UserProfile }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ token: string; user: UserProfile }>(res);
}

export async function fetchCurrentUser(): Promise<{ user: UserProfile }> {
  const res = await fetch('/api/auth/me', {
    headers: authHeaders(),
  });
  return parseJsonResponse<{ user: UserProfile }>(res);
}

export async function patchStudentContext(
  context: Partial<StudentContext>
): Promise<{ user: UserProfile }> {
  const res = await fetch('/api/user/context', {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(context),
  });
  return parseJsonResponse<{ user: UserProfile }>(res);
}

export async function fetchTrendingTopics(): Promise<{ trending: TrendingTopicItem[] }> {
  const res = await fetch('/api/problems/trending');
  return parseJsonResponse<{ trending: TrendingTopicItem[] }>(res);
}

export async function fetchProblemHistory(params?: {
  q?: string;
  category?: ProblemCategory | 'ALL';
}): Promise<{ problems: ProblemRecord[] }> {
  const query = new URLSearchParams();
  if (params?.q) query.set('q', params.q);
  if (params?.category && params.category !== 'ALL') query.set('category', params.category);
  const qs = query.toString();
  const res = await fetch(`/api/problems/history${qs ? `?${qs}` : ''}`, {
    headers: authHeaders(),
  });
  return parseJsonResponse<{ problems: ProblemRecord[] }>(res);
}

export async function solveProblemStream(params: {
  category: ProblemCategory;
  urgency_mode: UrgencyMode;
  language: PreferredLanguage;
  description: string;
  context: StudentContext;
  imageFile?: File | null;
  onDelta: (textChunk: string) => void;
  onComplete: (problem: ProblemRecord) => void;
}): Promise<void> {
  let body: BodyInit;
  const headers = authHeaders();

  if (params.imageFile) {
    const form = new FormData();
    form.append('category', params.category);
    form.append('urgency_mode', params.urgency_mode);
    form.append('language', params.language);
    form.append('description', params.description);
    form.append('context', JSON.stringify(params.context));
    form.append('image', params.imageFile);
    body = form;
  } else {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify({
      category: params.category,
      urgency_mode: params.urgency_mode,
      language: params.language,
      description: params.description,
      context: params.context,
    });
  }

  const res = await fetch('/api/problems/solve?stream=true', {
    method: 'POST',
    headers,
    body,
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Failed to solve problem (${res.status})`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('text/event-stream') || !res.body) {
    const json = await parseJsonResponse<{ problem: ProblemRecord }>(res);
    params.onComplete(json.problem);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let receivedComplete = false;

  const processBlock = (block: string) => {
    const lines = block.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      return;
    }

    if (eventName === 'delta' && typeof parsed.text === 'string') {
      params.onDelta(parsed.text);
    } else if (eventName === 'complete' && parsed.problem) {
      receivedComplete = true;
      params.onComplete(parsed.problem as ProblemRecord);
    } else if (eventName === 'error') {
      throw new Error((parsed.error as string) || 'Streaming failed.');
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex = buffer.indexOf('\n\n');
    while (sepIndex !== -1) {
      const block = buffer.slice(0, sepIndex).trim();
      buffer = buffer.slice(sepIndex + 2);
      if (block) {
        processBlock(block);
      }
      sepIndex = buffer.indexOf('\n\n');
    }
  }

  if (buffer.trim()) {
    processBlock(buffer.trim());
  }

  if (!receivedComplete) {
    throw new Error('Stream ended unexpectedly before receiving the structured solution.');
  }
}

export async function simplifyProblemSolution(params: {
  problemId: string;
  description: string;
  current_solution_markdown: string;
  language: PreferredLanguage;
  context: StudentContext;
}): Promise<{ simplified_markdown: string; analogy_title: string }> {
  const res = await fetch(`/api/problems/${encodeURIComponent(params.problemId)}/simplify`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      description: params.description,
      current_solution_markdown: params.current_solution_markdown,
      language: params.language,
      context: params.context,
    }),
  });
  return parseJsonResponse<{ simplified_markdown: string; analogy_title: string }>(res);
}

export async function updateProblemStatus(
  problemId: string,
  payload: { status?: CampusStatus; checklist_progress?: Record<string, boolean> }
): Promise<{ problem: ProblemRecord }> {
  const res = await fetch(`/api/problems/${encodeURIComponent(problemId)}/status`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ problem: ProblemRecord }>(res);
}

export async function generateFollowupEmail(
  problemId: string,
  customNote?: string
): Promise<{ email_draft: EmailDraft; problem: ProblemRecord }> {
  const res = await fetch(`/api/problems/${encodeURIComponent(problemId)}/followup-email`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ custom_note: customNote }),
  });
  return parseJsonResponse<{ email_draft: EmailDraft; problem: ProblemRecord }>(res);
}
