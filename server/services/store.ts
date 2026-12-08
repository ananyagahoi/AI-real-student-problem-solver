import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  CampusStatus,
  PreferredLanguage,
  ProblemCategory,
  ProblemQueryRecord,
  StudentContext,
  UserRecord,
} from '../types.ts';

interface DatabaseState {
  users: UserRecord[];
  problems: ProblemQueryRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'solvesphere-db.json');

function createSeedProblems(): ProblemQueryRecord[] {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

  return [
    {
      id: 'seed-trending-1',
      user_id: null,
      category: 'CAMPUS_MAIN_ISSUES',
      urgency_mode: 'QUICK_FIX',
      language: 'EN',
      description: 'Hostel Block B 3rd floor Wi-Fi keeps dropping every 15 minutes during evening online quizzes.',
      image_url: null,
      normalized_topic: 'Hostel Wi-Fi Drops & Dead Zones',
      status: 'SENT',
      checklist_progress: {},
      created_at: hoursAgo(6),
      updated_at: hoursAgo(6),
      structured_solution: {
        normalized_topic: 'Hostel Wi-Fi Drops & Dead Zones',
        action_steps: [
          {
            step_number: 1,
            authority: 'Campus IT Helpdesk / NOC',
            action: 'Log a ticket with your MAC address, room number, and router SSID timestamp of packet drops.',
            estimated_time: '2-4 hours',
          },
          {
            step_number: 2,
            authority: 'Hostel Warden',
            action: 'Request physical inspection of the 3rd-floor access point power-over-Ethernet switch.',
            estimated_time: '24 hours',
          },
          {
            step_number: 3,
            authority: 'Dean of Student Welfare',
            action: 'Escalate if outage affects scheduled online quizzes or proctored submissions.',
            estimated_time: '48 hours',
          },
        ],
        email_draft: {
          subject: 'Urgent: Frequent Wi-Fi Disconnections in Hostel Block B (3rd Floor)',
          recipient_suggestion: 'it-helpdesk@university.edu, warden.blockb@university.edu',
          body: 'Dear IT Support Team and Hostel Warden,\n\nI am writing to report recurring Wi-Fi disconnections on the 3rd floor of Hostel Block B. The access point drops packets every 15 minutes during evening hours (7 PM - 11 PM), disrupting coursework and online quizzes.\n\nCould the network team please inspect the floor access point and switch?\n\nThank you,\nStudent Resident, Hostel Block B',
        },
        whatsapp_summary:
          '*Hostel Wi-Fi Issue*\n- Log IT ticket with room & MAC address\n- Notify Block B Warden for AP switch check\n- Escalate to Student Welfare if quiz access is impacted',
        reasoning_summary:
          'Categorized as infrastructure connectivity issue; prioritized IT Helpdesk first since router AP faults require NOC diagnostics before warden escalation.',
      },
    },
    {
      id: 'seed-trending-2',
      user_id: null,
      category: 'ACADEMIC_PROBLEMS',
      urgency_mode: 'PANIC_MODE',
      language: 'EN',
      description: 'Exam tomorrow: Explain Deadlock conditions and Banker’s Algorithm with a crisp memory trick.',
      image_url: null,
      normalized_topic: 'Deadlock & Banker’s Algorithm Prep',
      status: 'DRAFTED',
      checklist_progress: {},
      created_at: hoursAgo(12),
      updated_at: hoursAgo(12),
      structured_solution: {
        normalized_topic: 'Deadlock & Banker’s Algorithm Prep',
        solution_markdown:
          '### Core Concept: The 4 Coffman Conditions\nA deadlock occurs **only** when all four conditions hold simultaneously:\n1. **Mutual Exclusion**: Only one process can hold a resource at a time.\n2. **Hold and Wait**: A process holds at least one resource while waiting for another.\n3. **No Preemption**: Resources cannot be forcibly taken away.\n4. **Circular Wait**: Process A waits for B, B waits for C, and C waits for A.\n\n### Banker’s Algorithm (Deadlock Avoidance)\nThink of the OS as a cautious bank manager. Before granting a resource request, it checks:\n- **Need = Max - Allocation**\n- Grant temporarily only if **Need <= Available**, then verify a **Safe Sequence** exists where every process finishes.',
        jargon_glossary: [
          {
            term: 'Mutual Exclusion',
            explanation: 'A rule where a resource like a printer can only be used by one process at a time.',
          },
          {
            term: 'Safe Sequence',
            explanation: 'An execution order of processes that guarantees every process gets what it needs without deadlocking.',
          },
          {
            term: 'No Preemption',
            explanation: 'A resource cannot be snatched from a running process until that process voluntarily releases it.',
          },
        ],
        study_checklist: [
          { id: 'c1', task: 'Memorize the 4 Coffman conditions (M-H-N-C)', completed: false },
          { id: 'c2', task: 'Solve one 5-process Need = Max - Allocation matrix by hand', completed: false },
          { id: 'c3', task: 'Practice identifying unsafe states vs actual deadlock', completed: false },
        ],
        flashcards: [
          {
            front: 'What are the 4 necessary conditions for a deadlock?',
            back: 'Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait.',
          },
          {
            front: 'How do you compute the Need matrix in Banker’s Algorithm?',
            back: 'Need[i][j] = Max[i][j] - Allocation[i][j].',
          },
          {
            front: 'Does an Unsafe State always mean the system is deadlocked?',
            back: 'No. An unsafe state means deadlock is possible if processes request max resources simultaneously.',
          },
        ],
        quiz: [
          {
            question: 'Which condition is broken if the OS forces a process to release held resources when denied a new one?',
            options: ['Mutual Exclusion', 'No Preemption', 'Circular Wait', 'Safe State'],
            correct_index: 1,
            explanation: 'Forcibly reclaiming resources breaks the No Preemption condition.',
          },
          {
            question: 'If Max = 7 and Allocation = 3 for a process, what is its Need?',
            options: ['10', '4', '3', '21'],
            correct_index: 1,
            explanation: 'Need = Max - Allocation = 7 - 3 = 4.',
          },
          {
            question: 'To break Circular Wait, resources are typically:',
            options: [
              'Assigned a strict global numbering order',
              'Given unlimited buffers',
              'Locked permanently',
              'Allocated randomly',
            ],
            correct_index: 0,
            explanation: 'Requesting resources only in strictly increasing numbered order prevents cycles.',
          },
        ],
        whatsapp_summary:
          '*Deadlock & Banker’s Prep*\n- 4 Conditions: Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait\n- Formula: *Need = Max - Allocation*\n- Safe Sequence = everyone finishes without blocking',
        reasoning_summary:
          'Structured for high-speed exam recall using Coffman conditions, the Need matrix formula, and 3 high-yield exam pitfalls.',
      },
    },
    {
      id: 'seed-trending-3',
      user_id: null,
      category: 'CAMPUS_MAIN_ISSUES',
      urgency_mode: 'QUICK_FIX',
      language: 'EN',
      description: 'Mess dinner closes too early on lab days when evening practicals end at 8:45 PM.',
      image_url: null,
      normalized_topic: 'Mess Timing Extension for Late Labs',
      status: 'DRAFTED',
      checklist_progress: {},
      created_at: hoursAgo(22),
      updated_at: hoursAgo(22),
      structured_solution: {
        normalized_topic: 'Mess Timing Extension for Late Labs',
        action_steps: [
          {
            step_number: 1,
            authority: 'Student Mess Committee Representative',
            action: 'Collect 15-20 signatures or lab timetable PDFs showing 8:45 PM dismissal.',
            estimated_time: '1 day',
          },
          {
            step_number: 2,
            authority: 'Chief Hostel Warden',
            action: 'Submit request for a 30-minute late-dinner token counter on Mon-Thu lab days.',
            estimated_time: '2-3 days',
          },
        ],
        email_draft: {
          subject: 'Request for Late Dinner Provision on Evening Lab Days',
          recipient_suggestion: 'mess.committee@university.edu, chief.warden@university.edu',
          body: 'Dear Mess Committee and Chief Warden,\n\nSeveral students have evening laboratory sessions ending at 8:45 PM, leaving insufficient time to reach the mess before 9:00 PM closure.\n\nWe kindly request a 30-minute late-dinner window or packed meal tokens on official lab days.\n\nSincerely,\nStudent Representative',
        },
        whatsapp_summary:
          '*Late Lab Mess Extension*\n- Attach official lab timetable\n- Request 30-min late dinner token via Mess Committee & Chief Warden',
        reasoning_summary: 'Focused on constructive policy adjustment backed by official timetable evidence.',
      },
    },
    {
      id: 'seed-trending-4',
      user_id: null,
      category: 'ACADEMIC_PROBLEMS',
      urgency_mode: 'DEEP_DIVE',
      language: 'EN',
      description: 'How to convert a recursive Memoization DP solution into bottom-up Tabulation?',
      image_url: null,
      normalized_topic: 'Dynamic Programming: Memoization to Tabulation',
      status: 'DRAFTED',
      checklist_progress: {},
      created_at: hoursAgo(30),
      updated_at: hoursAgo(30),
      structured_solution: {
        normalized_topic: 'Dynamic Programming: Memoization to Tabulation',
        solution_markdown:
          '### 3-Step Conversion Recipe\n1. **Copy the Base Cases** into your `dp` table initialization.\n2. **Reverse the Parameter Loops**: If recursion went from `n` down to `0`, iterate loops from `0` up to `n`.\n3. **Copy the Recurrence**: Replace recursive calls `solve(i-1)` with table lookups `dp[i-1]`.',
        jargon_glossary: [
          {
            term: 'Memoization',
            explanation: 'Top-down recursion that caches computed answers in a table so subproblems are solved once.',
          },
          {
            term: 'Tabulation',
            explanation: 'Bottom-up iteration that fills a DP table from base cases up to the target answer.',
          },
        ],
        study_checklist: [
          { id: 'dp1', task: 'Identify state variables & base cases', completed: false },
          { id: 'dp2', task: 'Trace loop order from smallest to largest subproblem', completed: false },
        ],
        flashcards: [
          {
            front: 'Main advantage of Tabulation over Memoization?',
            back: 'Avoids recursion call-stack overhead and stack overflow on deep inputs.',
          },
          {
            front: 'First step when converting Memoization to Tabulation?',
            back: 'Initialize the DP array with the exact base case values from the recursion.',
          },
        ],
        quiz: [
          {
            question: 'If a recursive DP starts at f(n, W) and recurses toward (0, 0), how should Tabulation iterate?',
            options: ['From 0 up to n and 0 up to W', 'From n down to 0', 'Randomly', 'Only odd indices'],
            correct_index: 0,
            explanation: 'Bottom-up tabulation computes smaller subproblems first so larger states can read them.',
          },
          {
            question: 'What replaces f(i - 1) in tabulation?',
            options: ['dp[i - 1]', 'f(i + 1)', 'new Array(i)', 'while(i > 0)'],
            correct_index: 0,
            explanation: 'Recursive function calls become direct array lookups.',
          },
          {
            question: 'Which technique can often reduce 2D DP space to 1D?',
            options: ['Rolling array / space optimization', 'Bubble sort', 'Binary search', 'Hash collisions'],
            correct_index: 0,
            explanation: 'Keeping only the previous row reduces O(N*W) space to O(W).',
          },
        ],
        whatsapp_summary:
          '*DP Memoization -> Tabulation*\n1. Initialize base cases in dp[]\n2. Reverse recursion direction with loops\n3. Replace solve(k) with dp[k]',
        reasoning_summary: 'Focused on deterministic 3-step mechanical conversion for coding interviews and exams.',
      },
    },
  ];
}

function loadDatabase(): DatabaseState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_PATH)) {
      const initial: DatabaseState = {
        users: [],
        problems: createSeedProblems(),
      };
      fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as DatabaseState;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      problems: Array.isArray(parsed.problems) ? parsed.problems : createSeedProblems(),
    };
  } catch (err) {
    console.error('Store initialization warning, using in-memory fallback:', err);
    return {
      users: [],
      problems: createSeedProblems(),
    };
  }
}

let state: DatabaseState = loadDatabase();

function persist(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf-8');
    fs.renameSync(tmpPath, DB_PATH);
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

export function findUserByEmail(email: string): UserRecord | undefined {
  const normalized = email.trim().toLowerCase();
  return state.users.find((u) => u.email.toLowerCase() === normalized);
}

export function findUserById(id: string): UserRecord | undefined {
  return state.users.find((u) => u.id === id);
}

export function createUser(input: {
  name: string;
  email: string;
  password_hash: string;
  branch?: string;
  semester?: string;
  roll_no?: string;
  hostel_block?: string;
}): UserRecord {
  const now = new Date().toISOString();
  const user: UserRecord = {
    id: crypto.randomUUID(),
    name: input.name,
    email: input.email.toLowerCase(),
    password_hash: input.password_hash,
    branch: input.branch || 'B.Tech CSE',
    semester: input.semester || 'Sem 5',
    roll_no: input.roll_no || '',
    hostel_block: input.hostel_block || 'Hostel Block B',
    preferred_language: 'EN',
    created_at: now,
    updated_at: now,
  };
  state.users.push(user);
  persist();
  return user;
}

export function updateUserContext(
  userId: string,
  ctx: Partial<StudentContext>
): UserRecord | undefined {
  const user = state.users.find((u) => u.id === userId);
  if (!user) return undefined;
  if (ctx.branch !== undefined) user.branch = ctx.branch;
  if (ctx.semester !== undefined) user.semester = ctx.semester;
  if (ctx.roll_no !== undefined) user.roll_no = ctx.roll_no;
  if (ctx.hostel_block !== undefined) user.hostel_block = ctx.hostel_block;
  if (ctx.preferred_language !== undefined) user.preferred_language = ctx.preferred_language;
  user.updated_at = new Date().toISOString();
  persist();
  return user;
}

export function createProblemQuery(
  input: Omit<ProblemQueryRecord, 'id' | 'created_at' | 'updated_at'>
): ProblemQueryRecord {
  const now = new Date().toISOString();
  const record: ProblemQueryRecord = {
    ...input,
    id: crypto.randomUUID(),
    created_at: now,
    updated_at: now,
  };
  state.problems.unshift(record);
  persist();
  return record;
}

export function findProblemById(id: string): ProblemQueryRecord | undefined {
  return state.problems.find((p) => p.id === id);
}

export function updateProblemQuery(
  id: string,
  updates: Partial<{
    status: CampusStatus;
    checklist_progress: Record<string, boolean>;
    structured_solution: ProblemQueryRecord['structured_solution'];
    normalized_topic: string;
  }>
): ProblemQueryRecord | undefined {
  const record = state.problems.find((p) => p.id === id);
  if (!record) return undefined;
  if (updates.status !== undefined) record.status = updates.status;
  if (updates.checklist_progress !== undefined) record.checklist_progress = updates.checklist_progress;
  if (updates.structured_solution !== undefined) record.structured_solution = updates.structured_solution;
  if (updates.normalized_topic !== undefined) record.normalized_topic = updates.normalized_topic;
  record.updated_at = new Date().toISOString();
  persist();
  return record;
}

export function listUserProblems(
  userId: string,
  filters: { q?: string; category?: ProblemCategory }
): ProblemQueryRecord[] {
  const q = filters.q?.trim().toLowerCase();
  return state.problems
    .filter((p) => {
      if (p.user_id !== userId) return false;
      if (filters.category && p.category !== filters.category) return false;
      if (q) {
        const hay = `${p.normalized_topic} ${p.description}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export interface TrendingTopicItem {
  topic: string;
  category: ProblemCategory;
  count: number;
  sample_prompt: string;
}

export function getTrendingTopics(): TrendingTopicItem[] {
  const sevenDaysAgo = Date.now() - 7 * 24 * 3600 * 1000;
  const recent = state.problems.filter((p) => new Date(p.created_at).getTime() >= sevenDaysAgo);

  const grouped = new Map<string, { topic: string; category: ProblemCategory; count: number; sample_prompt: string }>();

  for (const item of recent) {
    const key = item.normalized_topic.trim().toLowerCase();
    const existing = grouped.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      grouped.set(key, {
        topic: item.normalized_topic,
        category: item.category,
        count: 1,
        sample_prompt: item.description,
      });
    }
  }

  return Array.from(grouped.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);
}

export function sanitizeUser(user: UserRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    branch: user.branch,
    semester: user.semester,
    roll_no: user.roll_no,
    hostel_block: user.hostel_block,
    preferred_language: user.preferred_language as PreferredLanguage,
    created_at: user.created_at,
  };
}
