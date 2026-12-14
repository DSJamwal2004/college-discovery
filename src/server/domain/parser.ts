// Deterministic natural-language query understanding.
//
// Converts a student's message into structured criteria using a vocabulary built from the
// database (colleges, cities, states, exams). This always runs; when an LLM is configured,
// its extraction is merged on top (see server/ai). Nothing here invents data: unrecognised
// words are simply ignored and reported back as "not understood".

import { INDIAN_STATES, SPECIALIZATIONS, type Level, type Stream, type CollegeTypeValue } from "@/lib/taxonomy";
import type { ExamResult } from "./eligibility";

export type Intent = "search" | "compare" | "college_info" | "eligibility" | "exam_info" | "greeting" | "help";

export type SortKey = "relevance" | "fee_asc" | "ranking" | "name";

export interface Criteria {
  streams?: Stream[];
  level?: Level | null;
  interests?: string[];
  states?: string[];
  cities?: string[];
  /** city the student said "near" — results are filtered by its state */
  nearCity?: string | null;
  maxAnnualBudget?: number | null;
  maxTotalBudget?: number | null;
  collegeTypes?: CollegeTypeValue[];
  exams?: string[]; // exam slugs the student mentioned
  sort?: SortKey;
}

export interface ParsedQuery {
  intent: Intent;
  criteria: Criteria;
  /** College slugs explicitly mentioned */
  colleges: string[];
  /** 0-based positions referenced from previous results ("the first two", "these") */
  references: number[] | "all" | null;
  /** The message refines the previous request rather than starting a new one */
  refinement: boolean;
  wantsAlternatives: boolean;
  /** Academic details volunteered in the message */
  academics: { class12Percent?: number; class12Subjects?: string[]; graduationPercent?: number; exams?: ExamResult[] };
}

export interface Vocabulary {
  colleges: { slug: string; name: string; shortName: string | null; city: string; state: string }[];
  cities: { city: string; state: string }[];
  exams: { slug: string; name: string; shortName: string }[];
}

const CITY_ALIASES: Record<string, string> = {
  bangalore: "Bengaluru",
  bengaluru: "Bengaluru",
  bombay: "Mumbai",
  calcutta: "Kolkata",
  madras: "Chennai",
  trichy: "Tiruchirappalli",
  "new delhi": "New Delhi",
  gurgaon: "Gurugram",
  noida: "Noida",
};

const STATE_ALIASES: Record<string, string> = {
  tn: "Tamil Nadu",
  up: "Uttar Pradesh",
  mp: "Madhya Pradesh",
  wb: "West Bengal",
  orissa: "Odisha",
  "delhi ncr": "Delhi",
  ncr: "Delhi",
};

const EXAM_ALIASES: Record<string, string[]> = {
  "jee-main": ["jee main", "jee mains", "jee-main", "jeemain"],
  "jee-advanced": ["jee advanced", "jee adv", "jee-advanced", "jeeadv"],
  cat: ["cat"],
  bitsat: ["bitsat"],
  viteee: ["viteee"],
  "mht-cet": ["mht cet", "mht-cet", "mhtcet"],
  wbjee: ["wbjee"],
  snap: ["snap"],
  nmat: ["nmat"],
  srmjeee: ["srmjeee"],
  kiitee: ["kiitee"],
  met: ["manipal entrance test", "met"],
  gate: ["gate"],
};

const NUMBER = String.raw`(\d+(?:\.\d+)?)`;
const UNIT = String.raw`(lpa|lakhs?|lacs?|l|crores?|cr|k|thousand)?(?![a-z])`;

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function word(s: string) {
  return new RegExp(`(^|[^a-z0-9])${escapeRe(s.toLowerCase())}($|[^a-z0-9])`, "i");
}

export function parseMoney(num: string, unit?: string): number {
  const n = parseFloat(num);
  const u = (unit ?? "").toLowerCase();
  if (/^l|lakh|lac/.test(u)) return Math.round(n * 1e5);
  if (/^cr/.test(u)) return Math.round(n * 1e7);
  if (/^k|thousand/.test(u)) return Math.round(n * 1e3);
  // Bare small numbers in a fees context are almost always lakhs ("under 5")
  if (n < 100) return Math.round(n * 1e5);
  return Math.round(n);
}

function collegeAliases(v: Vocabulary) {
  const firstWords = new Map<string, number>();
  for (const c of v.colleges) {
    const fw = (c.shortName ?? c.name).split(/\s+/)[0].toLowerCase();
    firstWords.set(fw, (firstWords.get(fw) ?? 0) + 1);
  }
  const GENERIC = new Set(["indian", "national", "institute", "university", "college", "the", "delhi", "pune"]);
  return v.colleges.map((c) => {
    const aliases = new Set<string>([c.name.toLowerCase()]);
    if (c.shortName) {
      const sn = c.shortName.toLowerCase();
      aliases.add(sn);
      aliases.add(sn.replace(/\s+/g, ""));
      const parts = sn.split(/\s+/);
      if (parts.length === 2 && parts[0].length <= 4) aliases.add(parts[0] + parts[1][0]); // "iit bombay" → "iitb"
      const fw = parts[0];
      if (!GENERIC.has(fw) && firstWords.get(fw) === 1 && fw.length >= 3) aliases.add(fw);
    }
    return { slug: c.slug, aliases: [...aliases] };
  });
}

export function parseQuery(text: string, vocab: Vocabulary): ParsedQuery {
  const raw = text.trim();
  const t = ` ${raw.toLowerCase().replace(/[’']/g, "'")} `;
  const criteria: Criteria = {};
  const academics: ParsedQuery["academics"] = {};

  // ── Colleges mentioned (longest alias first so "iit bombay" beats "iit")
  const found: { slug: string; at: number }[] = [];
  const aliasList = collegeAliases(vocab)
    .flatMap((c) => c.aliases.map((a) => ({ slug: c.slug, alias: a })))
    .sort((a, b) => b.alias.length - a.alias.length);
  let scrub = t;
  for (const { slug, alias } of aliasList) {
    if (alias.length < 3) continue;
    const hit = word(alias).exec(scrub);
    if (hit) {
      if (!found.some((f) => f.slug === slug)) found.push({ slug, at: hit.index });
      scrub = scrub.replace(word(alias), (m) => " ".repeat(m.length));
    }
  }
  const colleges = found.sort((a, b) => a.at - b.at).map((f) => f.slug);

  // ── Stream / level / specialisation
  const streams = new Set<Stream>();
  if (/\b(engineering|b\.?\s?tech|btech|b\.e\.?|m\.?\s?tech|mtech)\b/.test(t)) streams.add("ENGINEERING");
  if (/\b(mba|pgdm|pgp|management|bba|business school|b-school)\b/.test(t)) streams.add("MANAGEMENT");
  if (/\b(commerce|b\.?com|bcom)\b/.test(t)) streams.add("COMMERCE");
  if (/\b(medical|mbbs|medicine|neet)\b/.test(t)) streams.add("MEDICAL");
  if (/\b(law|llb|clat)\b/.test(t)) streams.add("LAW");
  if (/\b(design|b\.?des|nift|nid)\b/.test(t)) streams.add("DESIGN");
  if (/\b(pharmacy|b\.?pharm)\b/.test(t)) streams.add("PHARMACY");
  if (/\b(arts|humanities|b\.?a\.?)\b/.test(t) && !/\bmba\b/.test(t)) streams.add("ARTS");

  const interests = new Set<string>();
  for (const spec of SPECIALIZATIONS) {
    if (spec.key === "general management" || spec.key === "commerce") continue; // handled as streams
    if (spec.patterns.some((p) => p.test(scrub))) {
      interests.add(spec.key);
      streams.add(spec.stream);
    }
  }
  if (streams.size) criteria.streams = [...streams];
  if (interests.size) criteria.interests = [...interests];

  if (/\b(m\.?\s?tech|mtech|masters?|postgraduate|post-graduate|pg|mba|pgdm|pgp|m\.?sc)\b/.test(t)) criteria.level = "POSTGRADUATE";
  else if (/\b(b\.?\s?tech|btech|b\.e\.?|undergraduate|ug|bachelor'?s?|b\.?com|bba|b\.?sc|after (class )?12(th)?)\b/.test(t)) criteria.level = "UNDERGRADUATE";
  else if (/\b(phd|doctoral|fellow programme)\b/.test(t)) criteria.level = "DOCTORAL";

  // ── Location
  const states = new Set<string>();
  const cities = new Set<string>();
  for (const s of INDIAN_STATES) if (word(s).test(scrub)) states.add(s);
  for (const [alias, s] of Object.entries(STATE_ALIASES)) if (word(alias).test(scrub)) states.add(s);
  const cityIndex = new Map<string, string>(); // lower → canonical
  for (const c of vocab.cities) cityIndex.set(c.city.toLowerCase(), c.city);
  for (const [alias, canonical] of Object.entries(CITY_ALIASES)) cityIndex.set(alias, canonical);
  for (const [lower, canonical] of [...cityIndex.entries()].sort((a, b) => b[0].length - a[0].length)) {
    if (word(lower).test(scrub)) {
      // "Delhi" is both a state and a city name: keep it as the state.
      if (states.has(canonical)) continue;
      cities.add(canonical);
    }
  }
  const near = /\b(near|around|close to|nearby)\s+([a-z ]+?)(?=\s(under|below|within|with|for|and|in|that|which|budget)\b|[,.?!]|\s*$)/.exec(t);
  if (near) {
    const place = near[2].trim();
    const canonical = cityIndex.get(place);
    if (canonical) {
      criteria.nearCity = canonical;
      cities.delete(canonical);
      const st = vocab.cities.find((c) => c.city === canonical)?.state;
      if (st) states.add(st);
    }
  }
  if (states.size) criteria.states = [...states];
  if (cities.size) criteria.cities = [...cities];

  // ── Budget
  const budgetRe = new RegExp(
    String.raw`(under|below|within|less than|upto|up to|max(?:imum)?|budget(?: of| is)?|around|about|≤|<)\s*(?:rs\.?|inr|₹)?\s*${NUMBER}\s*${UNIT}`,
    "i",
  );
  const m = budgetRe.exec(t) ?? new RegExp(String.raw`(?:rs\.?|inr|₹)\s*${NUMBER}\s*${UNIT}`, "i").exec(t);
  if (m) {
    const [num, unit] = m.length === 4 ? [m[2], m[3]] : [m[1], m[2]];
    if (!/lpa/i.test(unit ?? "")) {
      const value = parseMoney(num, unit);
      const total = /\b(total|overall|whole course|entire course|full course)\b/.test(t);
      if (total) criteria.maxTotalBudget = value;
      else criteria.maxAnnualBudget = value;
    }
  }
  if (/\b(cheap|cheapest|affordable|low(est)? fees?|budget-friendly|inexpensive)\b/.test(t)) criteria.sort = "fee_asc";
  if (/\b(top|best|highest)[- ]ranked\b|\bnirf\b|\branking\b/.test(t)) criteria.sort = "ranking";

  // ── Institution type
  const types = new Set<CollegeTypeValue>();
  if (/\b(government|govt|public)\b/.test(t)) types.add("GOVERNMENT");
  if (/\bprivate\b/.test(t)) types.add("PRIVATE");
  if (/\bdeemed\b/.test(t)) types.add("DEEMED");
  if (types.size) criteria.collegeTypes = [...types];

  // ── Exams and scores
  const examSlugs: string[] = [];
  const examResults: ExamResult[] = [];
  for (const [slug, aliases] of Object.entries(EXAM_ALIASES)) {
    if (!vocab.exams.some((e) => e.slug === slug)) continue;
    for (const a of aliases) {
      // "cat" and "met" are only treated as exams with an exam-ish neighbour word
      if ((a === "cat" || a === "met") && !new RegExp(`\\b${a}\\b\\s*(exam|score|percentile|\\d)|(in|for|through|via|took|gave|wrote|accepting)\\s+${a}\\b`).test(t)) continue;
      const re = word(a);
      if (re.test(t)) {
        examSlugs.push(slug);
        const near = new RegExp(`${escapeRe(a)}[^.]{0,40}?${NUMBER}\\s*(percentile|%ile|rank|air|crl)|${NUMBER}\\s*(percentile|%ile)[^.]{0,30}?${escapeRe(a)}|(rank|air|crl)\\s*(?:of\\s*)?${NUMBER}[^.]{0,30}?${escapeRe(a)}|${escapeRe(a)}[^.]{0,25}?(rank|air|crl)\\s*(?:of|is|:)?\\s*${NUMBER}`, "i").exec(t);
        if (near) {
          const r: ExamResult = { exam: slug };
          if (near[1] && near[2]) {
            if (/rank|air|crl/.test(near[2])) r.rank = Math.round(parseFloat(near[1]));
            else r.percentile = parseFloat(near[1]);
          } else if (near[3]) r.percentile = parseFloat(near[3]);
          else if (near[6]) r.rank = Math.round(parseFloat(near[6]));
          else if (near[8]) r.rank = Math.round(parseFloat(near[8]));
          examResults.push(r);
        }
        break;
      }
    }
  }
  if (examSlugs.length) criteria.exams = examSlugs;
  if (examResults.length) academics.exams = examResults;

  const twelfth = /(?:12th|class 12|class xii|xii|12 th|hsc|boards?)[^.%\d]{0,20}?(\d{2}(?:\.\d+)?)\s*(%|percent)|(\d{2}(?:\.\d+)?)\s*(%|percent)[^.]{0,20}?(?:12th|class 12|class xii|xii|boards?)/.exec(t);
  if (twelfth) academics.class12Percent = parseFloat(twelfth[1] ?? twelfth[3]);
  const grad = /(?:graduation|bachelor'?s|degree|cgpa)[^.%\d]{0,20}?(\d{2}(?:\.\d+)?)\s*(%|percent)/.exec(t);
  if (grad) academics.graduationPercent = parseFloat(grad[1]);
  if (/\bpcm\b/.test(t)) academics.class12Subjects = ["physics", "chemistry", "mathematics"];
  if (/\bpcb\b/.test(t)) academics.class12Subjects = ["physics", "chemistry", "biology"];
  if (/\bpcmb\b/.test(t)) academics.class12Subjects = ["physics", "chemistry", "mathematics", "biology"];

  // ── References to previous results
  let references: ParsedQuery["references"] = null;
  const ORD: Record<string, number> = { first: 0, second: 1, third: 2, fourth: 3, "1st": 0, "2nd": 1, "3rd": 2, "4th": 3 };
  const firstN = /\b(?:first|top)\s+(two|three|four|2|3|4)\b/.exec(t);
  if (firstN) {
    const n = { two: 2, three: 3, four: 4, "2": 2, "3": 3, "4": 4 }[firstN[1]]!;
    references = Array.from({ length: n }, (_, i) => i);
  } else {
    const ords = [...t.matchAll(/\b(first|second|third|fourth|1st|2nd|3rd|4th)\b/g)].map((x) => ORD[x[1]]);
    if (ords.length && /\b(compare|and|vs|one|option|college|result)\b/.test(t)) references = [...new Set(ords)];
    else if (/\b(these|them|those|all of them|both)\b/.test(t)) references = "all";
  }

  // ── Intent
  let intent: Intent = "search";
  if (/^\s*(hi|hello|hey|namaste|good (morning|evening|afternoon))\b[\s!.]*$/.test(t)) intent = "greeting";
  else if (/\b(help|what can you do|how does this work)\b/.test(t) && raw.length < 40) intent = "help";
  else if (/\b(compare|comparison|vs\.?|versus|difference between|better between)\b/.test(t)) intent = "compare";
  else if (/\b(eligib|am i eligible|can i (get|apply)|do i qualify|qualify for|requirements?|criteria|minimum marks)\b/.test(t)) intent = "eligibility";
  else if (/\b(which|what) (entrance )?exams?\b|\bexams? (do|should|for|needed|required)\b|\bentrance (exam|test)s?\b/.test(t)) intent = "exam_info";
  else if (colleges.length === 1 && !criteria.streams && /\b(tell me|about|details|info|information|fees?|courses?|programmes?|programs?|website|where is|placements?)\b/.test(t))
    intent = "college_info";

  const refinement =
    /^\s*(and|also|only|what about|how about|show|instead|now|but|ok|okay|then|in|under|below|cheaper|more|any|same)\b/.test(t.trim()) ||
    /\b(alternatives?|other options|instead|cheaper|more affordable|elsewhere|other (cities|states|locations))\b/.test(t);
  const wantsAlternatives = /\b(alternatives?|other options|similar|instead|elsewhere|other (cities|states|locations))\b/.test(t);
  if (/\bcheaper|more affordable\b/.test(t)) criteria.sort = "fee_asc";

  return { intent, criteria, colleges, references, refinement, wantsAlternatives, academics };
}

/** Merge new criteria into the conversation's previous criteria. */
export function mergeCriteria(prev: Criteria | undefined, next: Criteria, refinement: boolean): Criteria {
  const startsFresh = !refinement && (next.streams?.length || next.interests?.length);
  if (!prev || startsFresh) return { ...next };
  const merged: Criteria = { ...prev };
  for (const [k, v] of Object.entries(next) as [keyof Criteria, unknown][]) {
    if (v === undefined || (Array.isArray(v) && v.length === 0)) continue;
    (merged as Record<string, unknown>)[k] = v;
  }
  // A new location replaces the old one rather than adding to it.
  if (next.states?.length || next.cities?.length || next.nearCity) {
    merged.states = next.states;
    merged.cities = next.cities;
    merged.nearCity = next.nearCity ?? null;
  }
  return merged;
}

export function describeCriteria(c: Criteria): string[] {
  const out: string[] = [];
  if (c.interests?.length) out.push(c.interests.join(", "));
  else if (c.streams?.length) out.push(c.streams.map((s) => s.toLowerCase().replace("_", " ")).join(", "));
  if (c.level) out.push(c.level.toLowerCase());
  if (c.nearCity) out.push(`near ${c.nearCity} (same state: ${c.states?.join(", ")})`);
  else if (c.cities?.length) out.push(`in ${c.cities.join(", ")}`);
  else if (c.states?.length) out.push(`in ${c.states.join(", ")}`);
  if (c.maxAnnualBudget) out.push(`up to ₹${(c.maxAnnualBudget / 1e5).toFixed(1)} L/year`);
  if (c.maxTotalBudget) out.push(`up to ₹${(c.maxTotalBudget / 1e5).toFixed(1)} L total`);
  if (c.collegeTypes?.length) out.push(c.collegeTypes.map((x) => x.toLowerCase()).join("/"));
  if (c.exams?.length) out.push(`accepting ${c.exams.join(", ")}`);
  return out;
}
