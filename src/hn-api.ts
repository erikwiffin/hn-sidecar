// Thin client for the public Hacker News Firebase API. Read-only, no auth.
// https://github.com/HackerNews/API

const BASE = 'https://hacker-news.firebaseio.com/v0';

export interface HnItem {
  id: number;
  type?: 'job' | 'story' | 'comment' | 'poll' | 'pollopt';
  by?: string;
  time?: number; // epoch seconds
  text?: string;
  title?: string;
  url?: string;
  parent?: number;
  kids?: number[];
  descendants?: number;
  deleted?: boolean;
  dead?: boolean;
}

export interface HnUpdates {
  items: number[];
  profiles: string[];
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function fetchItem(id: string | number): Promise<HnItem | null> {
  return getJson<HnItem>(`${BASE}/item/${id}.json`);
}

export function fetchUpdates(): Promise<HnUpdates | null> {
  return getJson<HnUpdates>(`${BASE}/updates.json`);
}

/** Strip HTML tags and collapse whitespace into a short plain-text snippet. */
export function toSnippet(html: string | undefined, max = 140): string {
  if (!html) return '';
  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x2F;/g, '/')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}
