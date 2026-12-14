import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { as, anonymous, req, read, params, makeUser, resetVolatile } from "./helpers";
import { cookieJar } from "../setup";
import { db } from "@/lib/db";
import { POST as chat } from "@/app/api/assistant/chat/route";
import { GET as getConv } from "@/app/api/assistant/conversations/[id]/route";
import { setProvider, type LLMProvider } from "@/server/ai/provider";
import { resetVocabularyCache } from "@/server/ai/assistant";

type Reply = { text: string; mode: string; intent: string; cards?: { slug: string; name: string; programs: { annual: number | null }[] }[]; compare?: { names: string[] }; eligibility?: { result: { overall: string } }[] };

async function ask(message: string, conversationId?: string) {
  const r = await read(await chat(req("/api/assistant/chat", { method: "POST", json: { message, conversationId } })));
  expect(r.status).toBe(200);
  return r.body.data as { conversationId: string; reply: Reply };
}

let alice: { id: string }, bob: { id: string };
const known = async () => new Set((await db.college.findMany({ select: { slug: true } })).map((c) => c.slug));

beforeAll(async () => {
  alice = await makeUser("chat-alice@test.local");
  bob = await makeUser("chat-bob@test.local");
  resetVocabularyCache();
});
beforeEach(async () => {
  await resetVolatile();
  setProvider(null);
});
afterEach(() => setProvider(null));

describe("deterministic assistant (no AI provider)", () => {
  it("answers a search only with institutions from the database that satisfy the filters", async () => {
    as(alice.id);
    const { reply } = await ask("computer science colleges in Tamil Nadu under 3 lakh per year");
    expect(reply.mode).toBe("deterministic");
    expect(reply.cards?.length).toBeGreaterThan(0);
    const slugs = await known();
    for (const c of reply.cards!) {
      expect(slugs.has(c.slug)).toBe(true);
      const row = await db.college.findUniqueOrThrow({ where: { slug: c.slug } });
      expect(row.state).toBe("Tamil Nadu");
    }
  });

  it("keeps context for follow-ups", async () => {
    as(alice.id);
    const first = await ask("MBA colleges that accept CAT");
    expect(first.reply.cards!.map((c) => c.slug)).toEqual(expect.arrayContaining(["iim-ahmedabad"]));
    const second = await ask("compare the first two", first.conversationId);
    expect(second.reply.intent).toBe("compare");
    expect(second.reply.compare!.names).toHaveLength(2);
  });

  it("checks eligibility without claiming admission", async () => {
    as(alice.id);
    const { reply } = await ask("Am I eligible for IIT Bombay with 82% in class 12 PCM?");
    expect(reply.intent).toBe("eligibility");
    expect(reply.eligibility!.length).toBeGreaterThan(0);
    // JEE Advanced is a verified requirement the student has not supplied
    expect(reply.eligibility![0].result.overall).not.toBe("MEETS");
    expect(reply.text.toLowerCase()).not.toMatch(/\b(\d+%|percent) chance\b/);
  });

  it("says so when nothing matches instead of inventing results", async () => {
    as(alice.id);
    const { reply } = await ask("law colleges in Goa under 10000 rupees a year");
    expect(reply.cards ?? []).toHaveLength(0);
  });

  it("isolates conversations between users and anonymous visitors", async () => {
    as(alice.id);
    const { conversationId } = await ask("engineering colleges in Delhi");
    as(bob.id);
    expect((await getConv(req(""), params({ id: conversationId }))).status).toBe(404);
    // Bob cannot continue Alice's conversation either
    const hijack = await chat(req("/api/assistant/chat", { method: "POST", json: { message: "cheaper ones", conversationId } }));
    expect(hijack.status).toBe(404);

    anonymous();
    const anon = await ask("engineering colleges in Karnataka");
    const cookie = cookieJar.get("aiq_anon");
    expect(cookie).toBeTruthy();
    const stored = await db.conversation.findUniqueOrThrow({ where: { id: anon.conversationId } });
    expect(stored.anonKey).not.toBe(cookie); // only the hash is stored
    expect((await getConv(req(""), params({ id: anon.conversationId }))).status).toBe(200);
    anonymous("another-visitor-cookie-value-000000000000");
    expect((await getConv(req(""), params({ id: anon.conversationId }))).status).toBe(404);
  });

  it("validates and limits input", async () => {
    as(alice.id);
    const empty = await chat(req("/api/assistant/chat", { method: "POST", json: { message: "" } }));
    expect(empty.status).toBe(400);
    const huge = await chat(req("/api/assistant/chat", { method: "POST", json: { message: "x".repeat(601) } }));
    expect(huge.status).toBe(400);
  });
});

describe("with a (mock) language model", () => {
  const base: LLMProvider = { name: "mock", extract: async () => null, compose: async () => null };

  it("uses grounded rephrasing", async () => {
    as(alice.id);
    setProvider({ ...base, compose: async ({ facts }) => `Here are options. ${JSON.stringify(facts).includes("Indian Institute of Management Ahmedabad") ? "Indian Institute of Management Ahmedabad accepts CAT." : ""}` });
    const { reply } = await ask("MBA colleges that accept CAT");
    expect(reply.mode).toBe("ai");
  });

  it("discards an answer that names an institution not in the retrieved facts", async () => {
    as(alice.id);
    setProvider({ ...base, compose: async () => "You should also consider Indian Institute of Technology Madras and IIT Bombay." });
    const { reply } = await ask("MBA colleges that accept CAT");
    expect(reply.mode).toBe("deterministic");
    expect(reply.text).not.toMatch(/Madras/);
  });

  it("falls back to deterministic answers when the provider fails", async () => {
    as(alice.id);
    setProvider({
      name: "broken",
      extract: async () => {
        throw new Error("network down");
      },
      compose: async () => {
        throw new Error("network down");
      },
    });
    const { reply } = await ask("computer science colleges in Maharashtra");
    expect(reply.mode).toBe("deterministic");
    expect(reply.cards!.length).toBeGreaterThan(0);
  });

  it("ignores extracted criteria outside the vocabulary", async () => {
    as(alice.id);
    setProvider({
      ...base,
      extract: async () => ({
        intent: "search", streams: ["ASTROLOGY"], interests: ["underwater basket weaving"], states: [], cities: [], near_city: null, max_annual_budget: null, max_total_budget: null,
        college_types: [], exams_mentioned: ["fake-exam"], colleges_mentioned: ["Hogwarts"], refers_to_previous_results: false, wants_alternatives: false, class12_percent: null, graduation_percent: null,
      } as never),
    });
    const { reply } = await ask("engineering colleges in Delhi");
    const slugs = await known();
    for (const c of reply.cards ?? []) expect(slugs.has(c.slug)).toBe(true);
  });
});
