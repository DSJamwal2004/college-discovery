// Retrieval-grounded discovery assistant.
//
//   message → understand (deterministic parser [+ LLM extraction]) → merge with conversation context
//           → retrieve from the database with deterministic filters → evaluate eligibility (rules)
//           → rank (explainable scorer) → draft answer from records → optional LLM rewrite (validated)
//
// Every college, number and requirement in a reply comes from a database record. The LLM never
// selects colleges and never sees anything that was not retrieved.
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { notFound } from "@/server/http";
import { parseQuery, mergeCriteria, describeCriteria, type Criteria, type ParsedQuery, type Vocabulary } from "@/server/domain/parser";
import { evaluateEligibility, type StudentAcademics, type EligibilityResult, type OverallOutcome } from "@/server/domain/eligibility";
import { annualCost, rankCandidates, type Recommendation } from "@/server/domain/recommend";
import { searchColleges, searchSchema } from "@/server/services/search";
import { loadCandidates, toRuleInput } from "@/server/services/recommendations";
import { getProvider, mentionsOnlyKnownColleges, type Extraction } from "./provider";
import { SPECIALIZATIONS, STREAMS, STREAM_LABELS, type Stream, type Level, type CollegeTypeValue, COLLEGE_TYPES } from "@/lib/taxonomy";
import { inr } from "@/lib/format";
import { log } from "@/lib/logger";

export const chatSchema = z.object({
  conversationId: z.string().max(40).optional(),
  message: z.string().trim().min(1).max(600),
});

export interface Owner {
  userId?: string | null;
  anonKey?: string | null;
}

interface ConversationContext {
  criteria?: Criteria;
  lastResults?: { id: string; slug: string; name: string }[];
  academics?: StudentAcademics;
}

export interface ResultCard {
  id: string;
  slug: string;
  name: string;
  shortName: string | null;
  city: string;
  state: string;
  type: string;
  website: string | null;
  score: number;
  coverage: number;
  nirf?: Recommendation["college"]["nirf"];
  reasons: string[];
  tradeoffs: string[];
  unknowns: string[];
  verify: string[];
  programs: { name: string; degree: string; annual: number | null; estimated: boolean; feeStatus: string; feeYear: string | null; eligibility: OverallOutcome | null }[];
}

export interface EligibilityCard {
  college: { slug: string; name: string };
  program: { name: string; degree: string };
  result: EligibilityResult;
}

export interface AssistantReply {
  text: string;
  mode: "ai" | "deterministic";
  intent: string;
  understood: string[];
  cards?: ResultCard[];
  compare?: { ids: string[]; rows: { label: string; values: string[] }[]; names: string[] };
  eligibility?: EligibilityCard[];
  exams?: { slug: string; shortName: string; name: string; status: string; website: string | null; colleges: string[] }[];
  suggestions: string[];
  relaxations?: { label: string; count: number; prompt: string }[];
}

// ── Vocabulary (cached briefly; the catalogue changes rarely)
let vocabCache: { at: number; vocab: Vocabulary } | null = null;
export async function getVocabulary(): Promise<Vocabulary> {
  if (vocabCache && Date.now() - vocabCache.at < 5 * 60_000) return vocabCache.vocab;
  const [colleges, exams] = await Promise.all([
    db.college.findMany({ select: { slug: true, name: true, shortName: true, city: true, state: true } }),
    db.exam.findMany({ select: { slug: true, name: true, shortName: true } }),
  ]);
  const cities = [...new Map(colleges.map((c) => [c.city, { city: c.city, state: c.state }])).values()];
  vocabCache = { at: Date.now(), vocab: { colleges, cities, exams } };
  return vocabCache.vocab;
}
export function resetVocabularyCache() {
  vocabCache = null;
}

// ── Conversation ownership
async function loadConversation(id: string | undefined, owner: Owner) {
  if (!id) return null;
  const conv = await db.conversation.findUnique({ where: { id }, include: { messages: { orderBy: { createdAt: "desc" }, take: 6 } } });
  if (!conv) return null;
  const mine = (owner.userId && conv.userId === owner.userId) || (!conv.userId && owner.anonKey && conv.anonKey === owner.anonKey);
  if (!mine) throw notFound("Conversation");
  return conv;
}

export async function getConversation(id: string, owner: Owner) {
  const conv = await db.conversation.findUnique({ where: { id }, include: { messages: { orderBy: { createdAt: "asc" } } } });
  if (!conv) throw notFound("Conversation");
  const mine = (owner.userId && conv.userId === owner.userId) || (!conv.userId && owner.anonKey && conv.anonKey === owner.anonKey);
  if (!mine) throw notFound("Conversation");
  return conv;
}

export function listConversations(userId: string) {
  return db.conversation.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: 20, select: { id: true, title: true, updatedAt: true } });
}

// ── LLM extraction merged over deterministic parsing (validated against the vocabulary)
function applyExtraction(parsed: ParsedQuery, x: Extraction, vocab: Vocabulary): ParsedQuery {
  const c = parsed.criteria;
  const streams = x.streams.filter((s): s is Stream => (STREAMS as readonly string[]).includes(s));
  const interests = x.interests.filter((i) => SPECIALIZATIONS.some((s) => s.key === i));
  const exams = x.exams_mentioned.filter((e) => vocab.exams.some((v) => v.slug === e));
  const cityOf = (name: string) => vocab.cities.find((v) => v.city.toLowerCase() === name.toLowerCase());
  const types = x.college_types.filter((t): t is CollegeTypeValue => (COLLEGE_TYPES as readonly string[]).includes(t));
  const collegeSlugs = x.colleges_mentioned
    .map((n) => vocab.colleges.find((v) => v.name.toLowerCase() === n.toLowerCase() || v.shortName?.toLowerCase() === n.toLowerCase())?.slug)
    .filter((s): s is string => !!s);

  const criteria: Criteria = {
    ...c,
    streams: c.streams?.length ? c.streams : streams.length ? streams : undefined,
    interests: c.interests?.length ? c.interests : interests.length ? interests : undefined,
    level: c.level ?? (x.level as Level | null) ?? undefined,
    states: c.states?.length ? c.states : x.states.length ? x.states : undefined,
    cities: c.cities?.length ? c.cities : x.cities.filter((n) => cityOf(n)).map((n) => cityOf(n)!.city),
    maxAnnualBudget: c.maxAnnualBudget ?? (x.max_annual_budget_inr && x.max_annual_budget_inr > 1000 ? Math.round(x.max_annual_budget_inr) : undefined),
    maxTotalBudget: c.maxTotalBudget ?? (x.max_total_budget_inr && x.max_total_budget_inr > 1000 ? Math.round(x.max_total_budget_inr) : undefined),
    collegeTypes: c.collegeTypes?.length ? c.collegeTypes : types.length ? types : undefined,
    exams: c.exams?.length ? c.exams : exams.length ? exams : undefined,
  };
  if (!criteria.nearCity && x.near_city && cityOf(x.near_city)) {
    const near = cityOf(x.near_city)!;
    criteria.nearCity = near.city;
    criteria.states = [...new Set([...(criteria.states ?? []), near.state])];
  }
  if (!criteria.cities?.length) delete criteria.cities;
  const intent = parsed.intent === "search" && x.intent !== "search" && x.intent !== "unsupported" ? x.intent : parsed.intent;
  return {
    ...parsed,
    intent,
    criteria,
    colleges: parsed.colleges.length ? parsed.colleges : collegeSlugs,
    references: parsed.references ?? (x.refers_to_previous_results ? "all" : null),
    academics: {
      ...parsed.academics,
      class12Percent: parsed.academics.class12Percent ?? x.class12_percent ?? undefined,
      graduationPercent: parsed.academics.graduationPercent ?? x.graduation_percent ?? undefined,
    },
  };
}

function hasSearchCriteria(c: Criteria) {
  return !!(c.streams?.length || c.interests?.length || c.states?.length || c.cities?.length || c.maxAnnualBudget || c.maxTotalBudget || c.collegeTypes?.length || c.exams?.length);
}

function toSearchParams(c: Criteria, page = 1, limit = 50) {
  return searchSchema.parse({
    stream: c.streams,
    level: c.level ?? undefined,
    spec: c.interests,
    state: c.cities?.length ? undefined : c.states,
    city: c.cities,
    type: c.collegeTypes,
    exam: c.exams,
    maxAnnualFee: c.maxAnnualBudget ?? undefined,
    maxTotalFee: c.maxTotalBudget ?? undefined,
    sort: c.sort === "fee_asc" ? "fee_asc" : undefined,
    page,
    limit,
  });
}

function toCard(r: Recommendation): ResultCard {
  return {
    ...r.college,
    score: r.score,
    coverage: r.coverage,
    reasons: r.reasons,
    tradeoffs: r.tradeoffs,
    unknowns: r.unknowns,
    verify: r.verify,
    programs: r.programs.slice(0, 3).map((p) => {
      const cost = annualCost(p);
      return { name: p.name, degree: p.degree, annual: cost?.value ?? null, estimated: cost?.estimated ?? false, feeStatus: p.feeStatus, feeYear: p.feeAcademicYear, eligibility: p.eligibility?.overall ?? null };
    }),
  };
}

const EXAMPLES = [
  "Computer science colleges in Tamil Nadu under 2 lakh a year",
  "MBA colleges that accept CAT",
  "Am I eligible for IIT Bombay with 82% in class 12 PCM?",
  "Compare IIT Delhi and BITS Pilani",
];

/** The language model is optional: any failure degrades to the deterministic path. */
async function safely<T>(step: string, fn: () => Promise<T | null>): Promise<T | null> {
  try {
    return await fn();
  } catch (err) {
    log.warn("ai.provider_failed", { step, error: err instanceof Error ? err.message : String(err) });
    return null;
  }
}

// ── Main entry
export async function chat(input: z.infer<typeof chatSchema>, owner: Owner, profileAcademics?: StudentAcademics | null) {
  const vocab = await getVocabulary();
  const existing = await loadConversation(input.conversationId, owner);
  const ctx: ConversationContext = (existing?.context as ConversationContext | null) ?? {};

  let parsed = parseQuery(input.message, vocab);
  const provider = getProvider();
  if (provider) {
    const x = await safely("extract", () => provider.extract(input.message, {
      allowedInterests: SPECIALIZATIONS.map((s) => s.key),
      allowedExams: vocab.exams.map((e) => e.slug),
      collegeNames: vocab.colleges.map((c) => c.shortName ?? c.name),
      previousCriteria: ctx.criteria ?? null,
      recentTurns: (existing?.messages ?? []).reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content.slice(0, 400) })),
    }));
    if (x?.intent === "unsupported" && parsed.intent === "search" && !hasSearchCriteria(parsed.criteria) && !parsed.colleges.length) {
      parsed = { ...parsed, intent: "help" };
    } else if (x) parsed = applyExtraction(parsed, x, vocab);
  }

  // Academic details: profile < earlier in this conversation < this message
  const academics: StudentAcademics = {
    ...(profileAcademics ?? {}),
    ...stripNullish(ctx.academics ?? {}),
    ...stripNullish(parsed.academics),
    exams: mergeExams(profileAcademics?.exams, ctx.academics?.exams, parsed.academics.exams),
  };

  // Resolve references ("the first two", "these") against the previous results
  const referenced =
    parsed.references === "all"
      ? (ctx.lastResults ?? []).map((r) => r.slug)
      : Array.isArray(parsed.references)
        ? parsed.references.map((i) => ctx.lastResults?.[i]?.slug).filter((s): s is string => !!s)
        : [];
  const targetSlugs = [...new Set([...parsed.colleges, ...referenced])];

  let reply: AssistantReply;
  const criteria = mergeCriteria(ctx.criteria, parsed.criteria, parsed.refinement || (!!ctx.criteria && !hasSearchCriteria(parsed.criteria)));
  let facts: unknown = null;
  let nextResults = ctx.lastResults;

  switch (parsed.intent) {
    case "greeting":
    case "help":
      reply = {
        text: "I can find colleges by course, location, budget and entrance exam, explain eligibility requirements on file, and compare institutions. Every answer comes from AdmitIQ's records, with unverified information labelled. What are you looking for?",
        mode: "deterministic",
        intent: parsed.intent,
        understood: [],
        suggestions: EXAMPLES,
      };
      break;
    case "compare":
      reply = await answerCompare(targetSlugs, vocab);
      facts = reply.compare;
      if (reply.compare) nextResults = await resultsFromSlugs(targetSlugs);
      break;
    case "college_info":
      ({ reply, facts } = await answerCollegeInfo(targetSlugs[0], academics));
      if (targetSlugs[0]) nextResults = await resultsFromSlugs([targetSlugs[0]]);
      break;
    case "eligibility":
      ({ reply, facts } = await answerEligibility(targetSlugs, criteria, academics));
      break;
    case "exam_info":
      ({ reply, facts } = await answerExams(targetSlugs, criteria));
      break;
    default: {
      if (!hasSearchCriteria(criteria)) {
        reply = {
          text: "Tell me a little more so I can search: what would you like to study (for example computer science or an MBA), where, and roughly what you can spend per year?",
          mode: "deterministic",
          intent: "clarify",
          understood: [],
          suggestions: EXAMPLES.slice(0, 2),
        };
        break;
      }
      const exclude = parsed.wantsAlternatives ? new Set((ctx.lastResults ?? []).map((r) => r.id)) : new Set<string>();
      const out = await answerSearch(criteria, academics, exclude);
      reply = out.reply;
      facts = out.facts;
      nextResults = out.results;
    }
  }

  // Optional language polish, strictly grounded.
  if (provider && facts && reply.text) {
    const polished = await safely("compose", () => provider.compose({ question: input.message, intent: reply.intent, facts, draft: reply.text }));
    const allowed = collectNames(facts);
    if (polished && mentionsOnlyKnownColleges(polished, allowed, vocab.colleges.flatMap((c) => [c.name, c.shortName ?? ""]).filter(Boolean))) {
      reply = { ...reply, text: polished, mode: "ai" };
    } else if (polished) {
      log.warn("ai.compose_rejected", { reason: "unknown_institution" });
    }
  }

  // Persist
  const context: ConversationContext = { criteria, lastResults: nextResults, academics };
  const conversation = existing
    ? await db.conversation.update({ where: { id: existing.id }, data: { context: context as Prisma.InputJsonValue } })
    : await db.conversation.create({
        data: { userId: owner.userId ?? null, anonKey: owner.userId ? null : owner.anonKey ?? null, title: input.message.slice(0, 80), context: context as Prisma.InputJsonValue },
      });
  await db.message.createMany({
    data: [
      { conversationId: conversation.id, role: "user", content: input.message },
      { conversationId: conversation.id, role: "assistant", content: reply.text, data: reply as unknown as Prisma.InputJsonValue },
    ],
  });
  return { conversationId: conversation.id, reply };
}

function stripNullish<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && !(Array.isArray(v) && v.length === 0))) as Partial<T>;
}

function mergeExams(...lists: (StudentAcademics["exams"] | undefined)[]) {
  const map = new Map<string, NonNullable<StudentAcademics["exams"]>[number]>();
  for (const l of lists) for (const e of l ?? []) map.set(e.exam, { ...map.get(e.exam), ...stripNullish(e), exam: e.exam });
  return map.size ? [...map.values()] : undefined;
}

function collectNames(facts: unknown): string[] {
  const names: string[] = [];
  JSON.stringify(facts, (k, v) => {
    if ((k === "name" || k === "shortName") && typeof v === "string") names.push(v);
    if ((k === "names" || k === "usedBy") && Array.isArray(v)) names.push(...v.filter((x): x is string => typeof x === "string"));
    return v;
  });
  return names;
}

async function resultsFromSlugs(slugs: string[]) {
  return db.college.findMany({ where: { slug: { in: slugs } }, select: { id: true, slug: true, name: true } });
}

// ── Search & recommend
async function answerSearch(criteria: Criteria, academics: StudentAcademics, exclude: Set<string>) {
  const understood = describeCriteria(criteria);
  const found = await searchColleges(toSearchParams(criteria));
  const ids = found.hits.map((h) => h.id).filter((id) => !exclude.has(id));

  if (ids.length === 0) {
    const relaxations = await suggestRelaxations(criteria);
    const reply: AssistantReply = {
      text: `I couldn't find colleges in AdmitIQ's records matching all of: ${understood.join("; ")}.${relaxations.length ? " Relaxing one criterion would help:" : " Our dataset is still small, so try a broader search."}`,
      mode: "deterministic",
      intent: "search",
      understood,
      relaxations,
      suggestions: relaxations.map((r) => r.prompt).slice(0, 3),
    };
    return { reply, facts: { criteria: understood, results: [], relaxations }, results: [] };
  }

  const candidates = await loadCandidates(
    { streams: criteria.streams, level: criteria.level ?? undefined, interests: criteria.interests },
    academics,
    { collegeIds: ids },
  );
  const ranked = rankCandidates(candidates, {
    streams: criteria.streams,
    level: criteria.level ?? undefined,
    interests: criteria.interests,
    states: criteria.states,
    cities: criteria.cities,
    maxAnnualBudget: criteria.maxAnnualBudget ?? undefined,
    collegeTypes: criteria.collegeTypes,
  });
  if (criteria.sort === "fee_asc") ranked.sort((a, b) => (annualCost(a.programs[0])?.value ?? Infinity) - (annualCost(b.programs[0])?.value ?? Infinity));
  const top = ranked.slice(0, 6);
  const cards = top.map(toCard);

  const lines = cards.map((c, i) => {
    const p = c.programs[0];
    const fee = p?.annual != null ? `${inr(p.annual)}/yr${p.estimated ? " (est.)" : ""}${p.feeStatus !== "VERIFIED" ? ", unverified" : ""}` : "fee not on file";
    return `${i + 1}. ${c.shortName ?? c.name} (${c.city}): ${fee}${c.nirf?.rank ? `, NIRF ${c.nirf.year} ${c.nirf.category} #${c.nirf.rank}` : ""}`;
  });
  const near = criteria.nearCity ? ` Distance data isn't available yet, so "near ${criteria.nearCity}" means colleges in ${criteria.states?.join(", ")}.` : "";
  const text =
    `Found ${found.total} matching college${found.total === 1 ? "" : "s"}${exclude.size ? " (excluding ones I showed before)" : ""}. Ranked by how well they fit what you asked for:\n` +
    lines.join("\n") +
    `\n\nFees marked "est." are total programme fees divided by duration. Unverified figures should be confirmed on each college's official site.${near}`;

  return {
    reply: {
      text,
      mode: "deterministic" as const,
      intent: "search",
      understood,
      cards,
      suggestions: [
        cards.length >= 2 ? "Compare the first two" : "Show alternatives in another state",
        "Show cheaper options",
        academics.class12Percent == null ? "My class 12 score is 85% with PCM" : "Which entrance exams do these need?",
      ],
    },
    facts: { criteria: understood, results: cards.map(({ name, shortName, city, state, nirf, programs, reasons, tradeoffs, unknowns, verify }) => ({ name, shortName, city, state, nirf, programs, reasons, tradeoffs, unknowns, verify })) },
    results: cards.map((c) => ({ id: c.id, slug: c.slug, name: c.name })),
  };
}

async function suggestRelaxations(c: Criteria) {
  const options: { label: string; next: Criteria; prompt: string }[] = [];
  if (c.maxAnnualBudget || c.maxTotalBudget) options.push({ label: "Without the budget limit", next: { ...c, maxAnnualBudget: null, maxTotalBudget: null }, prompt: "Show options without the budget limit" });
  if (c.states?.length || c.cities?.length) options.push({ label: "Anywhere in India", next: { ...c, states: undefined, cities: undefined, nearCity: null }, prompt: "Show options anywhere in India" });
  if (c.collegeTypes?.length) options.push({ label: "Any institution type", next: { ...c, collegeTypes: undefined }, prompt: "Include all institution types" });
  if (c.exams?.length) options.push({ label: "Any entrance exam", next: { ...c, exams: undefined }, prompt: "Include colleges with other entrance exams" });
  if (c.interests?.length) options.push({ label: `Any ${c.streams?.map((s) => STREAM_LABELS[s]).join("/") ?? ""} programme`, next: { ...c, interests: undefined }, prompt: "Show any programme in this stream" });
  const counted = await Promise.all(options.map(async (o) => ({ ...o, count: (await searchColleges(toSearchParams(o.next, 1, 1))).total })));
  return counted.filter((o) => o.count > 0).map(({ label, count, prompt }) => ({ label, count, prompt }));
}

// ── Compare
async function answerCompare(slugs: string[], vocab: Vocabulary): Promise<AssistantReply> {
  if (slugs.length < 2) {
    return {
      text: "Which colleges should I compare? Name two to four, for example \"Compare IIT Delhi and BITS Pilani\", or search first and say \"compare the first two\".",
      mode: "deterministic",
      intent: "clarify",
      understood: [],
      suggestions: vocab.colleges.slice(0, 2).length === 2 ? [`Compare ${vocab.colleges[0].shortName ?? vocab.colleges[0].name} and ${vocab.colleges[1].shortName ?? vocab.colleges[1].name}`] : [],
    };
  }
  const colleges = await db.college.findMany({
    where: { slug: { in: slugs.slice(0, 4) } },
    include: {
      programs: { include: { exams: { include: { exam: { select: { shortName: true } } } } } },
      rankings: { where: { status: "VERIFIED", body: "NIRF" }, orderBy: { year: "desc" } },
    },
  });
  const ordered = slugs.map((s) => colleges.find((c) => c.slug === s)).filter((c): c is (typeof colleges)[number] => !!c);
  const names = ordered.map((c) => c.shortName ?? c.name);
  const feeRange = (c: (typeof ordered)[number]) => {
    const costs = c.programs.map((p) => annualCost(p)).filter((x): x is NonNullable<typeof x> => !!x).map((x) => x.value);
    if (!costs.length) return "Not on file";
    const verified = c.programs.some((p) => p.feeStatus === "VERIFIED");
    return `${inr(Math.min(...costs))}–${inr(Math.max(...costs))}/yr (est.${verified ? "" : ", unverified"})`;
  };
  const rows = [
    { label: "Location", values: ordered.map((c) => `${c.city}, ${c.state}`) },
    { label: "Type", values: ordered.map((c) => c.type.toLowerCase()) },
    { label: "NIRF 2025", values: ordered.map((c) => c.rankings.map((r) => `${r.category} #${r.rank}`).join(", ") || "Not ranked / not on file") },
    { label: "Programmes on file", values: ordered.map((c) => String(c.programs.length)) },
    { label: "Tuition range", values: ordered.map(feeRange) },
    { label: "Entrance exams", values: ordered.map((c) => [...new Set(c.programs.flatMap((p) => p.exams.map((e) => e.exam.shortName)))].join(", ") || "Not on file") },
  ];
  const text =
    `Here is how ${names.join(", ")} compare on the information AdmitIQ holds:\n` +
    rows.map((r) => `• ${r.label}: ${r.values.map((v, i) => `${names[i]}: ${v}`).join(" | ")}`).join("\n") +
    "\n\nRanks from different NIRF categories (e.g. Engineering vs Management) are not comparable. Open the full comparison for programmes, eligibility and sources.";
  return { text, mode: "deterministic", intent: "compare", understood: names, compare: { ids: ordered.map((c) => c.id), rows, names }, suggestions: ["Which entrance exams do these need?", "Am I eligible for these?"] };
}

// ── College info
async function answerCollegeInfo(slug: string | undefined, academics: StudentAcademics) {
  if (!slug) return { reply: { text: "Which college would you like to know about?", mode: "deterministic" as const, intent: "clarify", understood: [], suggestions: [] }, facts: null };
  const c = await db.college.findUnique({
    where: { slug },
    include: {
      programs: { include: { exams: { include: { exam: { select: { shortName: true } } } } } },
      rankings: { where: { status: "VERIFIED", body: "NIRF" }, orderBy: { year: "desc" } },
    },
  });
  if (!c) return { reply: { text: "I couldn't find that college in AdmitIQ's records.", mode: "deterministic" as const, intent: "college_info", understood: [], suggestions: [] }, facts: null };
  const progs = c.programs.map((p) => {
    const cost = annualCost(p);
    return `${p.degree} ${p.name}${cost ? ` (${inr(cost.value)}/yr${cost.estimated ? " est." : ""}${p.feeStatus !== "VERIFIED" ? ", unverified" : ""})` : ""}`;
  });
  const exams = [...new Set(c.programs.flatMap((p) => p.exams.map((e) => e.exam.shortName)))];
  const text =
    `${c.name} is a ${c.type.toLowerCase()} institution in ${c.city}, ${c.state}${c.established ? `, established ${c.established} (unverified)` : ""}.` +
    (c.rankings.length ? ` NIRF 2025: ${c.rankings.map((r) => `${r.category} #${r.rank}`).join(", ")} (verified).` : " It has no verified NIRF rank on file.") +
    `\nProgrammes on file: ${progs.join("; ")}.` +
    (exams.length ? `\nEntrance exams linked: ${exams.join(", ")}.` : "") +
    (c.website ? `\nOfficial website: ${c.website}` : "");
  void academics;
  return {
    reply: {
      text,
      mode: "deterministic" as const,
      intent: "college_info",
      understood: [c.shortName ?? c.name],
      suggestions: [`Am I eligible for ${c.shortName ?? c.name}?`, `Show alternatives to ${c.shortName ?? c.name} in ${c.state}`],
    },
    facts: { name: c.name, shortName: c.shortName, city: c.city, state: c.state, type: c.type, rankings: c.rankings.map((r) => ({ category: r.category, rank: r.rank, year: r.year })), programmes: progs, exams, website: c.website },
  };
}

// ── Eligibility
async function answerEligibility(slugs: string[], criteria: Criteria, academics: StudentAcademics) {
  const where: Prisma.ProgramWhereInput = slugs.length
    ? { college: { slug: { in: slugs } } }
    : criteria.streams?.length || criteria.interests?.length
      ? { stream: criteria.streams?.length ? { in: criteria.streams } : undefined, specialization: criteria.interests?.length ? { in: criteria.interests } : undefined, eligibility: { some: {} } }
      : { id: "__none__" };
  const programs = await db.program.findMany({
    where: { ...where, ...(criteria.level ? { level: criteria.level } : {}) },
    include: {
      college: { select: { slug: true, name: true, shortName: true } },
      eligibility: { include: { exam: { select: { slug: true, shortName: true } }, source: { select: { name: true, url: true } } } },
    },
    take: 12,
    orderBy: [{ college: { name: "asc" } }, { name: "asc" }],
  });
  if (!programs.length) {
    return {
      reply: {
        text: slugs.length ? "I don't have programmes on file for that college." : "Which college or course should I check eligibility for?",
        mode: "deterministic" as const,
        intent: slugs.length ? "eligibility" : "clarify",
        understood: [],
        suggestions: ["Am I eligible for IIT Bombay with 82% in class 12 PCM?"],
      },
      facts: null,
    };
  }
  const cards: EligibilityCard[] = programs.map((p) => ({
    college: { slug: p.college.slug, name: p.college.shortName ?? p.college.name },
    program: { name: p.name, degree: p.degree },
    result: evaluateEligibility(p.eligibility.map(toRuleInput), academics),
  }));
  const label: Record<OverallOutcome, string> = {
    MEETS: "meets every verified requirement on file",
    UNCONFIRMED: "appears to meet the requirements on file (some unverified)",
    NEEDS_INFO: "needs more details from you",
    MAY_NOT_MEET: "may not meet an unverified requirement",
    NOT_MET: "does not meet a verified requirement",
    NO_DATA: "has no structured requirements on file",
  };
  const missing = new Set(cards.flatMap((c) => c.result.checks.filter((x) => x.outcome === "UNKNOWN").map((x) => x.detail)));
  const text =
    cards.map((c) => `• ${c.college.name}, ${c.program.degree} ${c.program.name}: ${label[c.result.overall]}`).join("\n") +
    (missing.size ? `\n\nTo check further: ${[...missing].slice(0, 3).join(" ")}` : "") +
    "\n\nThis checks the requirements AdmitIQ has on file. It is not an admission prediction: seats depend on rank, category and counselling rounds.";
  return {
    reply: { text, mode: "deterministic" as const, intent: "eligibility", understood: describeCriteria(criteria), eligibility: cards, suggestions: ["Which entrance exams do these need?"] },
    facts: { academicsProvided: Object.keys(stripNullish(academics)), results: cards.map((c) => ({ name: c.college.name, programme: `${c.program.degree} ${c.program.name}`, overall: c.result.overall, checks: c.result.checks.map((x) => ({ requirement: x.requirement, outcome: x.outcome, detail: x.detail, verified: x.verified })) })) },
  };
}

// ── Exams
async function answerExams(slugs: string[], criteria: Criteria) {
  const exams = await db.exam.findMany({
    where: slugs.length
      ? { programs: { some: { program: { college: { slug: { in: slugs } } } } } }
      : criteria.streams?.length
        ? { streams: { hasSome: criteria.streams } }
        : {},
    include: { programs: { include: { program: { select: { college: { select: { slug: true, shortName: true, name: true } } } } } } },
  });
  const list = exams.map((e) => ({
    slug: e.slug,
    shortName: e.shortName,
    name: e.name,
    status: e.status,
    website: e.website,
    colleges: [...new Set(e.programs.map((p) => p.program.college).filter((c) => !slugs.length || slugs.includes(c.slug)).map((c) => c.shortName ?? c.name))],
  }));
  if (!list.length) {
    return { reply: { text: "I don't have entrance exam information on file for that yet. Check the college's official admissions page.", mode: "deterministic" as const, intent: "exam_info", understood: [], suggestions: [] }, facts: null };
  }
  const text =
    list.map((e) => `• ${e.shortName} (${e.name})${e.colleges.length ? `: used by ${e.colleges.join(", ")}` : ""}${e.status === "VERIFIED" ? "" : " [link unverified]"}`).join("\n") +
    "\n\nExam dates and eligibility change every year: confirm on each exam's official website.";
  return {
    reply: { text, mode: "deterministic" as const, intent: "exam_info", understood: slugs.length ? [] : describeCriteria(criteria), exams: list, suggestions: [] },
    facts: { exams: list.map((e) => ({ name: e.name, shortName: e.shortName, usedBy: e.colleges, status: e.status })) },
  };
}

