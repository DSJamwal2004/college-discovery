// LLM provider abstraction. The assistant works without any provider (deterministic mode);
// a provider only (1) extracts structured criteria from free text and (2) writes a short
// explanation from records that were already retrieved from the database.
//
// Configure with AI_PROVIDER=anthropic and ANTHROPIC_API_KEY. Model: AI_MODEL (default claude-opus-5-5).
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { log, errorFields } from "@/lib/logger";

export const extractionSchema = z.object({
  intent: z.enum(["search", "compare", "college_info", "eligibility", "exam_info", "greeting", "help", "unsupported"]),
  streams: z.array(z.string()),
  level: z.enum(["UNDERGRADUATE", "POSTGRADUATE", "DOCTORAL", "DIPLOMA"]).nullable(),
  interests: z.array(z.string()),
  states: z.array(z.string()),
  cities: z.array(z.string()),
  near_city: z.string().nullable(),
  max_annual_budget_inr: z.number().nullable(),
  max_total_budget_inr: z.number().nullable(),
  college_types: z.array(z.string()),
  colleges_mentioned: z.array(z.string()),
  exams_mentioned: z.array(z.string()),
  class12_percent: z.number().nullable(),
  graduation_percent: z.number().nullable(),
  refers_to_previous_results: z.boolean(),
});
export type Extraction = z.infer<typeof extractionSchema>;

export interface ExtractContext {
  allowedInterests: string[];
  allowedExams: string[];
  collegeNames: string[];
  previousCriteria: unknown;
  recentTurns: { role: "user" | "assistant"; content: string }[];
}

export interface ComposeInput {
  question: string;
  intent: string;
  /** Only these records may be mentioned. */
  facts: unknown;
  draft: string;
}

export interface LLMProvider {
  name: string;
  extract(message: string, ctx: ExtractContext): Promise<Extraction | null>;
  compose(input: ComposeInput): Promise<string | null>;
}

const EXTRACT_SYSTEM = `You convert a student's message to a college-discovery assistant into structured search criteria for Indian colleges.
Rules:
- Only fill a field when the message (or, for follow-ups, the conversation) states it. Otherwise use null or [].
- streams: values from ENGINEERING, MANAGEMENT, MEDICAL, LAW, ARTS, SCIENCE, COMMERCE, DESIGN, PHARMACY, HOTEL_MANAGEMENT.
- interests: only values from the allowed specialisation list provided.
- exams_mentioned: only slugs from the allowed exam list.
- colleges_mentioned: copy names exactly as they appear in the provided college list; never add colleges that are not in it.
- Budgets are in rupees: 1 lakh = 100000, 1 crore = 10000000. Salaries such as "LPA" or "package" are not budgets.
- "near <city>" goes to near_city, not cities.
- Use intent "unsupported" for requests unrelated to choosing colleges, courses, exams or admissions.`;

const COMPOSE_SYSTEM = `You are AdmitIQ's college discovery assistant for Indian students.
You receive the student's question and FACTS retrieved from AdmitIQ's database, plus a DRAFT answer that is already correct.
Rewrite the draft into a clear, friendly answer of at most 120 words.
Hard rules:
- Use only FACTS. Never add colleges, fees, ranks, cut-offs, dates, placement figures or requirements that are not in FACTS.
- Keep every caveat from the draft about unverified, estimated or missing information.
- Never promise admission or estimate admission chances.
- Do not use markdown tables or headings. Plain sentences; a short list is fine.`;

class AnthropicProvider implements LLMProvider {
  name = "anthropic";
  private client = new Anthropic({ timeout: 25_000, maxRetries: 1 });
  private model = process.env.AI_MODEL || "claude-opus-5-5";

  async extract(message: string, ctx: ExtractContext): Promise<Extraction | null> {
    try {
      const res = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: 4000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low", format: betaZodOutputFormat(extractionSchema) },
        system: EXTRACT_SYSTEM,
        messages: [
          {
            role: "user",
            content: JSON.stringify({
              allowed_interests: ctx.allowedInterests,
              allowed_exams: ctx.allowedExams,
              college_list: ctx.collegeNames,
              previous_criteria: ctx.previousCriteria ?? null,
              recent_turns: ctx.recentTurns.slice(-4),
              message,
            }),
          },
        ],
      });
      if (res.stop_reason === "refusal") return null;
      return res.parsed_output ?? null;
    } catch (err) {
      log.warn("ai.extract_failed", { provider: this.name, ...errorFields(err) });
      return null;
    }
  }

  async compose(input: ComposeInput): Promise<string | null> {
    try {
      const res = await this.client.beta.messages.create({
        model: this.model,
        max_tokens: 4000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low" },
        system: COMPOSE_SYSTEM,
        messages: [{ role: "user", content: JSON.stringify({ question: input.question, intent: input.intent, FACTS: input.facts, DRAFT: input.draft }) }],
      });
      if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return null;
      const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
      return text || null;
    } catch (err) {
      log.warn("ai.compose_failed", { provider: this.name, ...errorFields(err) });
      return null;
    }
  }
}

let cached: LLMProvider | null | undefined;

export function getProvider(): LLMProvider | null {
  if (cached !== undefined) return cached;
  const wanted = (process.env.AI_PROVIDER ?? "").toLowerCase();
  cached = wanted === "anthropic" && (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) ? new AnthropicProvider() : null;
  return cached;
}

/** Test hook */
export function setProvider(p: LLMProvider | null) {
  cached = p;
}

/**
 * Guard against invented institutions: every capitalised multi-word name that looks like an
 * institution must be one of the allowed names. Returns false if the text names anything else.
 */
export function mentionsOnlyKnownColleges(text: string, allowed: string[], everyKnown: string[]): boolean {
  const lower = text.toLowerCase();
  const allowedLower = allowed.map((a) => a.toLowerCase());
  // Any known college that is not part of the retrieved facts must not appear.
  for (const name of everyKnown) {
    const n = name.toLowerCase();
    if (n.length > 3 && lower.includes(n) && !allowedLower.some((a) => a.includes(n) || n.includes(a))) return false;
  }
  // Any institution-like phrase must match an allowed name.
  const phrases = text.match(/\b(?:[A-Z][\w.&'-]*\s+){0,5}(?:Institute|University|College|IIT|IIM|NIT|School)(?:\s+(?:of\s+)?[A-Z][\w.&'-]*){0,5}/g) ?? [];
  return phrases.every((p) => {
    const pl = p.toLowerCase().trim();
    return allowedLower.some((a) => a.includes(pl) || pl.includes(a)) || pl.split(/\s+/).length <= 1;
  });
}
