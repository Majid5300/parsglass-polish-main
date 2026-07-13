// Glass Finder: smart model search + visit tracking (localStorage-based)

import type { Model as ModelEntry } from "@/lib/api/types";
import type { Product as AdminProduct } from "@/lib/api/types";

/* ─────────── normalization ─────────── */

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function normalize(input: string): string {
  if (!input) return "";
  let s = input.trim().toLowerCase();
  // Persian/Arabic digits → English
  s = s.replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));
  s = s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
  // Arabic letters → Persian
  s = s.replace(/ي/g, "ی").replace(/ك/g, "ک");
  // Collapse spaces
  s = s.replace(/\s+/g, " ");
  return s;
}

/** Token-level aliases applied as whole-token replacement or prefix expansion. */
const TOKEN_ALIASES: Record<string, string> = {
  ip: "iphone",
  mi: "redmi",
  xiaomi: "redmi",
  not: "note",
  sam: "samsung",
};

export function expandAliases(s: string): string {
  return s
    .split(" ")
    .map((tok) => {
      const k = tok.toLowerCase();
      if (TOKEN_ALIASES[k]) return TOKEN_ALIASES[k];
      // Prefix-expand: e.g. "ip15" → "iphone15"
      for (const key of Object.keys(TOKEN_ALIASES)) {
        if (k.length > key.length && k.startsWith(key) && /[\d-]/.test(k[key.length])) {
          return TOKEN_ALIASES[key] + k.slice(key.length);
        }
      }
      return tok;
    })
    .join(" ");
}

export function normalizeAndExpand(input: string): string {
  return expandAliases(normalize(input));
}

/** Space + non-alphanumeric-stripped form for loose comparisons.
 *  Also collapses sequences like "a 52" → "a52" and "note 20" → "note20". */
export function compact(input: string): string {
  return normalizeAndExpand(input).replace(/[^a-z0-9\u0600-\u06FF]/g, "");
}

/* ─────────── fuzzy ─────────── */

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[b.length];
}

/* ─────────── data parsing ─────────── */

/** Split a model "similar" field into individual model strings.
 *  Persian comma «،», English comma "," and dot "." are all separators. */
export function splitSimilar(arr: string[] | string | undefined): string[] {
  if (!arr) return [];
  const raw = Array.isArray(arr) ? arr.join("،") : arr;
  return raw
    .split(/[،,.]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export type ModelGroup = {
  entry: ModelEntry;
  /** The leader/header name (the model entry's name). */
  leader: string;
  /** Tokens parsed from `similar` (siblings of the leader). */
  siblings: string[];
  /** All tokens including the leader, split per separator. */
  all: string[];
};

export function getAllGroups(kind?: "glass" | "lens", modelsList?: ModelEntry[]): ModelGroup[] {
  const list = modelsList || [];
  const filtered = kind
    ? list.filter((m: ModelEntry) => (m.kind === "lens" ? "lens" : "glass") === kind)
    : list;
  return filtered.map((entry: ModelEntry) => {
    // Leader name may itself contain comma/dot separators — split it too.
    const leaderTokens = splitSimilar(entry.name);
    const siblings = splitSimilar(entry.similar);
    const leader = leaderTokens[0] || siblings[0] || "";
    const all = Array.from(new Set([...leaderTokens, ...siblings].filter(Boolean)));
    return { entry, leader, siblings: all.filter((t) => t !== leader), all };
  });
}

/* ─────────── search ─────────── */

export type SearchResult = {
  group: ModelGroup;
  /** Which token in the group matched the query. */
  matchedToken: string;
};

export function searchGroups(query: string, groups?: ModelGroup[]): SearchResult[] {
  const q = normalizeAndExpand(query);
  const qc = compact(query);
  if (!q) return [];
  const list = groups ?? getAllGroups();
  const out: SearchResult[] = [];
  const seen = new Set<string>();
  // Strict exact-token match: token (split on ،,.) must equal the query
  // after normalization. No prefix/substring/fuzzy fallback — the user
  // wants only the exact model they typed.
  // Levenshtein kept for future use; silence unused-import warnings.
  void levenshtein;
  for (const g of list) {
    for (const tok of g.all) {
      const nt = normalizeAndExpand(tok);
      const ntc = compact(tok);
      if (!nt) continue;
      if (nt === q || ntc === qc) {
        if (!seen.has(g.entry.id)) {
          seen.add(g.entry.id);
          out.push({ group: g, matchedToken: tok as string });
        }
        break;
      }
    }
  }
  return out;
}

/** Returns the next prefix-completion candidate that EXTENDS the user's text.
 *  Suggests one individual model token at a time (not whole comma strings). */
export function ghostCompletion(query: string, groups?: ModelGroup[]): string | null {
  const raw = query;
  if (!raw.trim()) return null;
  const nq = normalizeAndExpand(raw);
  const nqc = compact(raw);
  const list = groups ?? getAllGroups();
  const candidates: string[] = [];
  let hasExact = false;
  for (const g of list) {
    for (const tok of g.all) {
      const nt = normalizeAndExpand(tok);
      const ntc = compact(tok);
      if (nt === nq || ntc === nqc) {
        hasExact = true;
        continue;
      }
      if ((nt.length > nq.length && nt.startsWith(nq)) ||
          (ntc.length > nqc.length && ntc.startsWith(nqc))) {
        candidates.push(tok as string);
      }
    }
  }
  if (hasExact && candidates.length === 0) return null;
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.length - b.length);
  return candidates[0];
}

/* ─────────── available products for a group ─────────── */

export function productsForGroup(group: ModelGroup, productsList?: AdminProduct[]): AdminProduct[] {
  const list = productsList || [];
  const id = group.entry.id;
  return list.filter((p: AdminProduct) => p.models?.some((m: any) => m.modelId === id));
}

/* ─────────── visit tracking ─────────── */

const VISITS_KEY = "parsglass_glass_finder_visits_v1";
const SESSION_FLAG = "parsglass_glass_finder_session_v1";

export type VisitRow = { date: string; count: number };

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getVisits(): VisitRow[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(VISITS_KEY);
    return raw ? (JSON.parse(raw) as VisitRow[]) : [];
  } catch {
    return [];
  }
}

export function recordVisit() {
  if (typeof window === "undefined") return;
  const t = todayKey();
  try {
    const flag = sessionStorage.getItem(SESSION_FLAG);
    if (flag === t) return;
    sessionStorage.setItem(SESSION_FLAG, t);
  } catch {}
  const list = getVisits();
  const idx = list.findIndex((r) => r.date === t);
  if (idx >= 0) list[idx].count += 1;
  else list.push({ date: t, count: 1 });
  try {
    localStorage.setItem(VISITS_KEY, JSON.stringify(list));
  } catch {}
}

export function visitsInRange(fromISO: string, toISO: string): VisitRow[] {
  return getVisits()
    .filter((r) => r.date >= fromISO && r.date <= toISO)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}
