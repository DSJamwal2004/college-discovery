// Shared vocabulary used by search, the importer, the recommender and the
// natural-language parser. Pure data + pure functions (safe on client and server).

export const STREAMS = [
  "ENGINEERING",
  "MANAGEMENT",
  "MEDICAL",
  "LAW",
  "ARTS",
  "SCIENCE",
  "COMMERCE",
  "DESIGN",
  "PHARMACY",
  "HOTEL_MANAGEMENT",
] as const;
export type Stream = (typeof STREAMS)[number];

export const STREAM_LABELS: Record<Stream, string> = {
  ENGINEERING: "Engineering",
  MANAGEMENT: "Management",
  MEDICAL: "Medical",
  LAW: "Law",
  ARTS: "Arts",
  SCIENCE: "Science",
  COMMERCE: "Commerce",
  DESIGN: "Design",
  PHARMACY: "Pharmacy",
  HOTEL_MANAGEMENT: "Hotel Management",
};

export const LEVELS = ["DIPLOMA", "UNDERGRADUATE", "POSTGRADUATE", "DOCTORAL", "CERTIFICATE"] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_LABELS: Record<Level, string> = {
  DIPLOMA: "Diploma",
  UNDERGRADUATE: "Undergraduate",
  POSTGRADUATE: "Postgraduate",
  DOCTORAL: "Doctoral",
  CERTIFICATE: "Certificate",
};

export const COLLEGE_TYPES = ["GOVERNMENT", "PRIVATE", "DEEMED", "AUTONOMOUS"] as const;
export type CollegeTypeValue = (typeof COLLEGE_TYPES)[number];
export const COLLEGE_TYPE_LABELS: Record<CollegeTypeValue, string> = {
  GOVERNMENT: "Government",
  PRIVATE: "Private",
  DEEMED: "Deemed university",
  AUTONOMOUS: "Autonomous",
};

export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat",
  "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
  "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan",
  "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
] as const;

/** Canonical specialisations with the phrases that identify them. Order matters: first match wins. */
export const SPECIALIZATIONS: { key: string; label: string; stream: Stream; patterns: RegExp[] }[] = [
  { key: "computer science", label: "Computer Science", stream: "ENGINEERING", patterns: [/\bcomputer\b/, /\bcse\b/, /\bcs\b/, /software/, /\bai\b|artificial intelligence|machine learning|data science/] },
  { key: "information technology", label: "Information Technology", stream: "ENGINEERING", patterns: [/information technology/, /\bit\b/] },
  { key: "electronics and communication", label: "Electronics & Communication", stream: "ENGINEERING", patterns: [/electronics?\s*(and|&)?\s*(tele)?communication/, /\bece\b/, /\bentc\b/, /telecom/] },
  { key: "electronics and instrumentation", label: "Electronics & Instrumentation", stream: "ENGINEERING", patterns: [/instrumentation/] },
  { key: "electrical", label: "Electrical Engineering", stream: "ENGINEERING", patterns: [/electrical/, /\beee?\b/] },
  { key: "mechanical", label: "Mechanical Engineering", stream: "ENGINEERING", patterns: [/mechanical/, /\bmech\b/] },
  { key: "civil", label: "Civil Engineering", stream: "ENGINEERING", patterns: [/\bcivil\b/] },
  { key: "chemical", label: "Chemical Engineering", stream: "ENGINEERING", patterns: [/chemical/] },
  { key: "aerospace", label: "Aerospace Engineering", stream: "ENGINEERING", patterns: [/aero(space|nautical)/] },
  { key: "general management", label: "Management (MBA/PGP)", stream: "MANAGEMENT", patterns: [/\bmba\b/, /business administration/, /management/, /\bpgp\b/, /\bpgdm\b/] },
  { key: "commerce", label: "Commerce", stream: "COMMERCE", patterns: [/commerce/, /\bb\.?com\b/] },
  { key: "economics", label: "Economics", stream: "ARTS", patterns: [/economics/] },
];

export function normalizeSpecialization(name: string): string | null {
  const s = name.toLowerCase().replace(/&/g, " and ");
  for (const spec of SPECIALIZATIONS) {
    if (spec.patterns.some((p) => p.test(s))) return spec.key;
  }
  return null;
}

export function specializationLabel(key: string | null | undefined): string | null {
  if (!key) return null;
  return SPECIALIZATIONS.find((s) => s.key === key)?.label ?? key;
}

/** Degree string → level + stream, used by the importer and seed. */
export function classifyDegree(degree: string, fallbackStream: Stream): { level: Level; stream: Stream } {
  const d = degree.toLowerCase().replace(/\s+/g, "");
  let level: Level = "UNDERGRADUATE";
  if (/phd|fellow|doctor/.test(d)) level = "DOCTORAL";
  else if (/^m\.|^m(tech|e|sc|com|a|ba|des)|mba|emba|pgdm|pgp|master/.test(d)) level = "POSTGRADUATE";
  else if (/diploma/.test(d)) level = "DIPLOMA";
  let stream: Stream = fallbackStream;
  if (/^(b|m)\.?(tech|e\.?)$/.test(d)) stream = "ENGINEERING";
  else if (/mba|emba|pgdm|pgp|bba|management/.test(d)) stream = "MANAGEMENT";
  else if (/^(b|m)\.?com/.test(d)) stream = "COMMERCE";
  else if (/^(b|m)\.?a\.?$/.test(d)) stream = "ARTS";
  else if (/^(b|m)\.?sc/.test(d)) stream = "SCIENCE";
  else if (/^(b|m)\.?des/.test(d)) stream = "DESIGN";
  else if (/^(b|m)\.?pharm/.test(d)) stream = "PHARMACY";
  else if (/mbbs|bds|md\b|ms\b/.test(d)) stream = "MEDICAL";
  else if (/llb|llm/.test(d)) stream = "LAW";
  return { level, stream };
}

export const SUBJECTS = ["physics", "chemistry", "mathematics", "biology", "english", "economics", "accountancy", "computer science"] as const;

export function normalizeSubject(s: string): string {
  const t = s.trim().toLowerCase();
  if (/^(math|maths|mathematics)$/.test(t)) return "mathematics";
  if (/^(phy|physics)$/.test(t)) return "physics";
  if (/^(chem|chemistry)$/.test(t)) return "chemistry";
  if (/^(bio|biology)$/.test(t)) return "biology";
  return t;
}

export function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
