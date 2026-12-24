// One small client for the Till Paid API.
export const API = (import.meta.env.PUBLIC_BACKEND_API_URL || '').replace(
  /\/$/,
  ''
);

export type Status = 'held' | 'sent' | 'confirmed' | 'cancelled' | 'expired';
export interface SessionType {
  _id?: string;
  title: string;
  minutes: number;
  price: number;
}
export interface OpenWindow {
  day: number;
  start: string;
  end: string;
}
export interface CoachPage {
  name: string;
  slug: string;
  headline: string;
  timeZone: string;
  currency: string;
  holdHours: number;
  sessionTypes: SessionType[];
  // A test account with made-up data.
  demo?: boolean;
}
export interface Profile extends CoachPage {
  email: string;
  payInstructions: string;
  meetingLink: string;
  windows: OpenWindow[];
  daysOff: string[];
  hasRecovery?: boolean;
  hasCalendar?: boolean;
  // When a test account closes. Empty for real ones.
  demoUntil?: string | null;
}
export interface ClientBooking {
  monthly?: boolean;
  title: string;
  minutes: number;
  price: number;
  currency: string;
  start: string;
  status: Status;
  holdUntil: string | null;
  reference: string;
  client: { name: string };
  coach: { name: string; slug: string; timeZone: string; demo?: boolean };
  payInstructions: string;
  meetingLink: string;
}
export interface CoachBooking {
  _id: string;
  token: string;
  monthly?: boolean;
  title: string;
  minutes: number;
  price: number;
  currency: string;
  start: string;
  status: Status;
  holdUntil: string | null;
  reference: string;
  // Cancelled after a payment, and the tutor has not settled it yet.
  owed?: boolean;
  // The student did not come to this confirmed lesson.
  missed?: boolean;
  note: string;
  createdAt: string;
  client: { name: string; email: string; phone: string };
}

export interface MonthlyStudent {
  _id: string;
  name: string;
  phone: string;
  fee: number;
  currency: string;
  dueDay: number;
  since: string;
  ended: boolean;
  paid: { month: string; amount: number }[];
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Some browsers block this storage or have no room left. Pages then work without what was kept.
export const kept = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
export const keep = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};

const KEY = 'nexushq-token';
export const session = {
  get: () => kept(KEY),
  set: (token: string) => {
    if (!keep(KEY, token))
      throw new Error(
        'Your browser does not let this site keep you signed in. Allow cookies and site data for it, then try again.'
      );
  },
  clear: () => {
    if (session.get()) localStorage.removeItem(KEY);
  },
};

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; signedIn?: boolean } = {}
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API}/api${path}`, {
      method: options.method ?? 'GET',
      headers: {
        ...(options.body !== undefined && {
          'Content-Type': 'application/json',
        }),
        ...(options.signedIn && { Authorization: `Bearer ${session.get()}` }),
      },
      ...(options.body !== undefined && { body: JSON.stringify(options.body) }),
    });
  } catch {
    throw new ApiError(
      0,
      'Could not reach Till Paid. Check your connection and try again.'
    );
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new ApiError(
      response.status,
      data?.message ??
        'Till Paid did not answer properly. Try again in a minute.'
    );
  return data as T;
}

// The API sleeps when nobody uses it. Waking it while someone types makes the button answer at once.
export const wake = () => {
  void fetch(`${API}/api/ready`).catch(() => undefined);
};

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Try again.';
