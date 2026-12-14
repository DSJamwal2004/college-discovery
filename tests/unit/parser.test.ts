import { describe, it, expect } from "vitest";
import { parseQuery, mergeCriteria, parseMoney, type Vocabulary } from "@/server/domain/parser";

const vocab: Vocabulary = {
  colleges: [
    { slug: "iit-bombay", name: "Indian Institute of Technology Bombay", shortName: "IIT Bombay", city: "Mumbai", state: "Maharashtra" },
    { slug: "iit-delhi", name: "Indian Institute of Technology Delhi", shortName: "IIT Delhi", city: "New Delhi", state: "Delhi" },
    { slug: "bits-pilani", name: "Birla Institute of Technology and Science, Pilani", shortName: "BITS Pilani", city: "Pilani", state: "Rajasthan" },
    { slug: "vit-vellore", name: "Vellore Institute of Technology", shortName: "VIT Vellore", city: "Vellore", state: "Tamil Nadu" },
    { slug: "pict-pune", name: "Pune Institute of Computer Technology", shortName: "PICT Pune", city: "Pune", state: "Maharashtra" },
  ],
  cities: [
    { city: "Mumbai", state: "Maharashtra" }, { city: "Pune", state: "Maharashtra" }, { city: "New Delhi", state: "Delhi" },
    { city: "Vellore", state: "Tamil Nadu" }, { city: "Pilani", state: "Rajasthan" }, { city: "Bengaluru", state: "Karnataka" },
  ],
  exams: [
    { slug: "jee-main", name: "Joint Entrance Examination (Main)", shortName: "JEE Main" },
    { slug: "jee-advanced", name: "JEE (Advanced)", shortName: "JEE Advanced" },
    { slug: "cat", name: "Common Admission Test", shortName: "CAT" },
    { slug: "bitsat", name: "BITSAT", shortName: "BITSAT" },
  ],
};

describe("parseMoney", () => {
  it("handles lakh, crore, k and bare numbers", () => {
    expect(parseMoney("5", "lakh")).toBe(500000);
    expect(parseMoney("2.5", "L")).toBe(250000);
    expect(parseMoney("1", "cr")).toBe(10000000);
    expect(parseMoney("300", "k")).toBe(300000);
    expect(parseMoney("4")).toBe(400000);
    expect(parseMoney("350000")).toBe(350000);
  });
});

describe("parseQuery", () => {
  it("extracts course, location and budget from a search", () => {
    const q = parseQuery("Computer science colleges in Maharashtra under 3 lakh per year", vocab);
    expect(q.intent).toBe("search");
    expect(q.criteria.interests).toEqual(["computer science"]);
    expect(q.criteria.streams).toContain("ENGINEERING");
    expect(q.criteria.states).toEqual(["Maharashtra"]);
    expect(q.criteria.maxAnnualBudget).toBe(300000);
  });

  it("treats 'near <city>' as the city's state and remembers the city", () => {
    const q = parseQuery("B.Tech CSE near Pune within ₹2.5L", vocab);
    expect(q.criteria.nearCity).toBe("Pune");
    expect(q.criteria.states).toEqual(["Maharashtra"]);
    expect(q.criteria.level).toBe("UNDERGRADUATE");
    expect(q.criteria.maxAnnualBudget).toBe(250000);
  });

  it("distinguishes total budget", () => {
    const q = parseQuery("MBA with total fees under 20 lakh", vocab);
    expect(q.criteria.streams).toEqual(["MANAGEMENT"]);
    expect(q.criteria.maxTotalBudget).toBe(2000000);
    expect(q.criteria.maxAnnualBudget).toBeUndefined();
  });

  it("ignores salary figures (LPA)", () => {
    const q = parseQuery("colleges with packages around 20 LPA", vocab);
    expect(q.criteria.maxAnnualBudget).toBeUndefined();
  });

  it("detects comparison of named colleges", () => {
    const q = parseQuery("Compare IIT Bombay vs BITS Pilani", vocab);
    expect(q.intent).toBe("compare");
    expect(q.colleges).toEqual(["iit-bombay", "bits-pilani"]);
  });

  it("resolves short aliases without confusing similar colleges", () => {
    const q = parseQuery("compare iitb and iitd", vocab);
    expect(q.colleges.sort()).toEqual(["iit-bombay", "iit-delhi"]);
  });

  it("detects references to earlier results", () => {
    expect(parseQuery("compare the first two", vocab).references).toEqual([0, 1]);
    expect(parseQuery("compare these", vocab).references).toBe("all");
  });

  it("detects follow-up refinements", () => {
    const q = parseQuery("show alternatives in Karnataka", vocab);
    expect(q.refinement).toBe(true);
    expect(q.wantsAlternatives).toBe(true);
    expect(q.criteria.states).toEqual(["Karnataka"]);
  });

  it("extracts academic details and exam scores", () => {
    const q = parseQuery("Am I eligible for IIT Bombay with 82% in class 12 PCM and jee main 97.5 percentile?", vocab);
    expect(q.intent).toBe("eligibility");
    expect(q.colleges).toEqual(["iit-bombay"]);
    expect(q.academics.class12Percent).toBe(82);
    expect(q.academics.class12Subjects).toEqual(["physics", "chemistry", "mathematics"]);
    expect(q.academics.exams).toEqual([{ exam: "jee-main", percentile: 97.5 }]);
  });

  it("extracts exam ranks", () => {
    const q = parseQuery("my JEE Main rank is 15000, which colleges?", vocab);
    expect(q.academics.exams).toEqual([{ exam: "jee-main", rank: 15000 }]);
  });

  it("does not mistake the word 'cat' for the exam without context", () => {
    expect(parseQuery("my cat likes engineering", vocab).criteria.exams).toBeUndefined();
    expect(parseQuery("MBA colleges through CAT", vocab).criteria.exams).toEqual(["cat"]);
  });

  it("recognises exam questions and college info questions", () => {
    expect(parseQuery("Which entrance exam do I need for BITS Pilani?", vocab).intent).toBe("exam_info");
    expect(parseQuery("Tell me about VIT Vellore", vocab).intent).toBe("college_info");
    expect(parseQuery("hello", vocab).intent).toBe("greeting");
  });

  it("detects institution type and sort preferences", () => {
    const q = parseQuery("cheapest government engineering colleges", vocab);
    expect(q.criteria.collegeTypes).toEqual(["GOVERNMENT"]);
    expect(q.criteria.sort).toBe("fee_asc");
  });
});

describe("mergeCriteria", () => {
  it("keeps previous criteria on refinement and replaces location", () => {
    const prev = { interests: ["computer science"], streams: ["ENGINEERING" as const], states: ["Maharashtra"], maxAnnualBudget: 300000 };
    const merged = mergeCriteria(prev, { states: ["Karnataka"] }, true);
    expect(merged).toMatchObject({ interests: ["computer science"], states: ["Karnataka"], maxAnnualBudget: 300000 });
  });
  it("starts fresh when a new course is requested", () => {
    const merged = mergeCriteria({ interests: ["computer science"], states: ["Delhi"] }, { streams: ["MANAGEMENT"] }, false);
    expect(merged).toEqual({ streams: ["MANAGEMENT"] });
  });
});
