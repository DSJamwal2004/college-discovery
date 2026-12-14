// Reference data with provenance. Everything marked VERIFIED here was checked by reading
// the cited official page on RETRIEVED (see DATA_QUALITY_AUDIT.md §6). Everything else is
// UNVERIFIED and is shown with that label in the product.

export const RETRIEVED = new Date("2026-12-14T00:00:00Z");

export const SOURCES = {
  nirfEngineering2025: {
    id: "src-nirf-2025-engineering",
    name: "NIRF India Rankings 2025: Engineering",
    publisher: "National Institutional Ranking Framework, Ministry of Education, Government of India",
    url: "https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html",
    kind: "GOVERNMENT",
  },
  nirfManagement2025: {
    id: "src-nirf-2025-management",
    name: "NIRF India Rankings 2025: Management",
    publisher: "National Institutional Ranking Framework, Ministry of Education, Government of India",
    url: "https://www.nirfindia.org/Rankings/2025/ManagementRanking.html",
    kind: "GOVERNMENT",
  },
  jeeAdvancedEligibility: {
    id: "src-jee-advanced-2027-eligibility",
    name: "JEE (Advanced) 2027: Eligibility criteria",
    publisher: "Joint Admission Board / IIT Delhi (organising institute, 2027)",
    url: "https://jeeadv.ac.in/eligibility.html",
    kind: "EXAM_BODY",
  },
  jeeAdvancedHome: {
    id: "src-jee-advanced-2027-home",
    name: "JEE (Advanced) 2027: Official website",
    publisher: "IIT Delhi (organising institute, 2027)",
    url: "https://jeeadv.ac.in/",
    kind: "EXAM_BODY",
  },
  catHome: {
    id: "src-cat-2026-home",
    name: "CAT 2026: Official website",
    publisher: "Indian Institutes of Management",
    url: "https://iimcat.ac.in/",
    kind: "EXAM_BODY",
  },
} as const;

type Status = "VERIFIED" | "UNVERIFIED";

export interface ExamSeed {
  slug: string;
  name: string;
  shortName: string;
  conductingBody: string | null;
  website: string | null;
  level: "National" | "State" | "Institute";
  streams: string[];
  scoreType: "PERCENTILE" | "RANK" | "SCORE";
  description: string;
  status: Status;
  sourceId?: string;
}

export const EXAMS: ExamSeed[] = [
  {
    slug: "jee-main",
    name: "Joint Entrance Examination (Main)",
    shortName: "JEE Main",
    conductingBody: "National Testing Agency (NTA)",
    website: "https://jeemain.nta.nic.in/",
    level: "National",
    streams: ["ENGINEERING"],
    scoreType: "PERCENTILE",
    description: "National engineering entrance used for admission to NITs, IIITs and other centrally funded institutes through JoSAA, by many state and private institutions, and as the qualifying step for JEE (Advanced).",
    status: "UNVERIFIED",
  },
  {
    slug: "jee-advanced",
    name: "Joint Entrance Examination (Advanced)",
    shortName: "JEE Advanced",
    conductingBody: "The IITs, under the Joint Admission Board (organising institute for 2027: IIT Delhi)",
    website: "https://jeeadv.ac.in/",
    level: "National",
    streams: ["ENGINEERING"],
    scoreType: "RANK",
    description: "Entrance examination for undergraduate admission to the Indian Institutes of Technology. JEE (Advanced) 2027 is organised by IIT Delhi. Candidates must first be among the top 2,50,000 successful candidates in the JEE (Main) B.E./B.Tech paper.",
    status: "VERIFIED",
    sourceId: SOURCES.jeeAdvancedHome.id,
  },
  {
    slug: "cat",
    name: "Common Admission Test",
    shortName: "CAT",
    conductingBody: "Indian Institutes of Management (rotating convenor)",
    website: "https://iimcat.ac.in/",
    level: "National",
    streams: ["MANAGEMENT"],
    scoreType: "PERCENTILE",
    description: "Entrance test for postgraduate management programmes at the IIMs and many other business schools.",
    status: "VERIFIED",
    sourceId: SOURCES.catHome.id,
  },
  { slug: "gate", name: "Graduate Aptitude Test in Engineering", shortName: "GATE", conductingBody: "IISc and the IITs (rotating organiser)", website: null, level: "National", streams: ["ENGINEERING"], scoreType: "SCORE", description: "National test used for M.Tech/M.E. admissions and some PSU recruitment. The organising institute and website change every year.", status: "UNVERIFIED" },
  { slug: "bitsat", name: "BITS Admission Test", shortName: "BITSAT", conductingBody: "Birla Institute of Technology and Science, Pilani", website: "https://admissions.bits-pilani.ac.in/", level: "Institute", streams: ["ENGINEERING"], scoreType: "SCORE", description: "Computer-based test for first-degree programmes at the BITS Pilani, Goa and Hyderabad campuses.", status: "UNVERIFIED" },
  { slug: "viteee", name: "VIT Engineering Entrance Examination", shortName: "VITEEE", conductingBody: "Vellore Institute of Technology", website: "https://viteee.vit.ac.in/", level: "Institute", streams: ["ENGINEERING"], scoreType: "RANK", description: "Entrance examination for B.Tech programmes at VIT campuses.", status: "UNVERIFIED" },
  { slug: "met", name: "Manipal Entrance Test", shortName: "MET", conductingBody: "Manipal Academy of Higher Education", website: "https://manipal.edu/", level: "Institute", streams: ["ENGINEERING"], scoreType: "RANK", description: "Entrance test for programmes at Manipal Academy of Higher Education institutions, including MIT Manipal.", status: "UNVERIFIED" },
  { slug: "srmjeee", name: "SRM Joint Engineering Entrance Examination", shortName: "SRMJEEE", conductingBody: "SRM Institute of Science and Technology", website: "https://www.srmist.edu.in/", level: "Institute", streams: ["ENGINEERING"], scoreType: "RANK", description: "Entrance examination for B.Tech programmes at SRM IST campuses.", status: "UNVERIFIED" },
  { slug: "kiitee", name: "KIIT Entrance Examination", shortName: "KIITEE", conductingBody: "Kalinga Institute of Industrial Technology", website: "https://kiit.ac.in/", level: "Institute", streams: ["ENGINEERING", "MANAGEMENT"], scoreType: "RANK", description: "Entrance examination for programmes at KIIT.", status: "UNVERIFIED" },
  { slug: "mht-cet", name: "Maharashtra Common Entrance Test", shortName: "MHT CET", conductingBody: "State CET Cell, Maharashtra", website: "https://cetcell.mahacet.org/", level: "State", streams: ["ENGINEERING"], scoreType: "PERCENTILE", description: "State entrance test used for engineering admissions in Maharashtra through centralised admission process (CAP) rounds.", status: "UNVERIFIED" },
  { slug: "wbjee", name: "West Bengal Joint Entrance Examination", shortName: "WBJEE", conductingBody: "West Bengal Joint Entrance Examinations Board", website: "https://wbjeeb.nic.in/", level: "State", streams: ["ENGINEERING"], scoreType: "RANK", description: "State entrance examination used for engineering admissions in West Bengal, including Jadavpur University.", status: "UNVERIFIED" },
  { slug: "snap", name: "Symbiosis National Aptitude Test", shortName: "SNAP", conductingBody: "Symbiosis International (Deemed University)", website: "https://www.snaptest.org/", level: "Institute", streams: ["MANAGEMENT"], scoreType: "PERCENTILE", description: "Entrance test for MBA programmes at Symbiosis institutes.", status: "UNVERIFIED" },
  { slug: "nmat", name: "NMAT by GMAC", shortName: "NMAT", conductingBody: "Graduate Management Admission Council (GMAC)", website: "https://www.mba.com/exams/nmat", level: "National", streams: ["MANAGEMENT"], scoreType: "SCORE", description: "Management entrance test used by NMIMS and other business schools.", status: "UNVERIFIED" },
];

/** Programme ↔ exam links. `match` filters a college's programmes by degree regex. */
export const PROGRAM_EXAMS: { college: string; match: RegExp; exam: string; status: Status; sourceId?: string; notes?: string }[] = [
  { college: "iit-bombay", match: /^B\.?Tech/i, exam: "jee-advanced", status: "VERIFIED", sourceId: SOURCES.jeeAdvancedEligibility.id, notes: "Seat allocation through JoSAA counselling." },
  { college: "iit-delhi", match: /^B\.?Tech/i, exam: "jee-advanced", status: "VERIFIED", sourceId: SOURCES.jeeAdvancedEligibility.id, notes: "Seat allocation through JoSAA counselling." },
  { college: "iit-bombay", match: /^M\.?Tech/i, exam: "gate", status: "UNVERIFIED" },
  { college: "nit-trichy", match: /^B\.?Tech/i, exam: "jee-main", status: "UNVERIFIED", notes: "Seat allocation through JoSAA counselling." },
  { college: "dtu-delhi", match: /^B\.?Tech/i, exam: "jee-main", status: "UNVERIFIED", notes: "Delhi admissions are made through JAC Delhi counselling." },
  { college: "nsut-delhi", match: /^B\.?Tech/i, exam: "jee-main", status: "UNVERIFIED", notes: "Delhi admissions are made through JAC Delhi counselling." },
  { college: "thapar-patiala", match: /^B\.?E/i, exam: "jee-main", status: "UNVERIFIED" },
  { college: "pict-pune", match: /^B\.?E/i, exam: "mht-cet", status: "UNVERIFIED" },
  { college: "pict-pune", match: /^B\.?E/i, exam: "jee-main", status: "UNVERIFIED" },
  { college: "jadavpur-university", match: /^B\.?E/i, exam: "wbjee", status: "UNVERIFIED" },
  { college: "bits-pilani", match: /^B\.?E/i, exam: "bitsat", status: "UNVERIFIED" },
  { college: "vit-vellore", match: /^B\.?Tech/i, exam: "viteee", status: "UNVERIFIED" },
  { college: "manipal-mit", match: /^B\.?Tech/i, exam: "met", status: "UNVERIFIED" },
  { college: "srm-kattankulathur", match: /^B\.?Tech/i, exam: "srmjeee", status: "UNVERIFIED" },
  { college: "kiit-bhubaneswar", match: /^B\.?Tech/i, exam: "kiitee", status: "UNVERIFIED" },
  { college: "iim-ahmedabad", match: /^MBA/i, exam: "cat", status: "UNVERIFIED" },
  { college: "iim-bangalore", match: /^MBA/i, exam: "cat", status: "UNVERIFIED" },
  { college: "sibm-pune", match: /^MBA/i, exam: "snap", status: "UNVERIFIED" },
  { college: "nmims-mumbai", match: /^MBA/i, exam: "nmat", status: "UNVERIFIED" },
];

export interface RuleSeed {
  key: string;
  colleges: string[];
  match: RegExp;
  qualification: "CLASS_12" | "GRADUATION";
  minPercent?: number;
  requiredSubjects?: string[];
  exam?: string;
  minExamPercentile?: number;
  maxExamRank?: number;
  notes?: string;
  academicYear?: string;
  status: Status;
  sourceId?: string;
}

export const ELIGIBILITY: RuleSeed[] = [
  // Verified on jeeadv.ac.in/eligibility.html (JEE Advanced 2027)
  {
    key: "iit-pcm",
    colleges: ["iit-bombay", "iit-delhi"],
    match: /^B\.?Tech/i,
    qualification: "CLASS_12",
    requiredSubjects: ["physics", "chemistry", "mathematics"],
    notes: "Class XII (or equivalent) must be taken for the first time in 2026 or 2027, with Physics, Chemistry and Mathematics as compulsory subjects.",
    academicYear: "2027-28",
    status: "VERIFIED",
    sourceId: SOURCES.jeeAdvancedEligibility.id,
  },
  {
    key: "iit-jee-main-top",
    colleges: ["iit-bombay", "iit-delhi"],
    match: /^B\.?Tech/i,
    qualification: "CLASS_12",
    exam: "jee-main",
    maxExamRank: 250000,
    notes: "To sit JEE (Advanced) 2027 a candidate must be among the top 2,50,000 successful candidates (all categories) in the JEE (Main) 2027 B.E./B.Tech paper. Admission is then by JEE (Advanced) rank.",
    academicYear: "2027-28",
    status: "VERIFIED",
    sourceId: SOURCES.jeeAdvancedEligibility.id,
  },
  {
    key: "iit-class12-marks",
    colleges: ["iit-bombay", "iit-delhi"],
    match: /^B\.?Tech/i,
    qualification: "CLASS_12",
    minPercent: 75,
    notes: "Commonly published Class XII performance criterion: 75% aggregate (65% for SC, ST and PwD candidates) or a place in the top 20 percentile of the board. Not yet verified for 2027 against the information brochure.",
    status: "UNVERIFIED",
  },
  {
    key: "jee-main-class12",
    colleges: ["nit-trichy", "dtu-delhi", "nsut-delhi"],
    match: /^B\.?Tech/i,
    qualification: "CLASS_12",
    minPercent: 75,
    requiredSubjects: ["physics", "mathematics"],
    notes: "Commonly published JoSAA criterion: 75% in Class 12 (65% for SC/ST) or top 20 percentile of the board, with Physics and Mathematics plus one of Chemistry, Biology, Biotechnology or a technical vocational subject. Not yet verified for the current year.",
    status: "UNVERIFIED",
  },
  { key: "jee-main-required", colleges: ["nit-trichy", "dtu-delhi", "nsut-delhi"], match: /^B\.?Tech/i, qualification: "CLASS_12", exam: "jee-main", status: "UNVERIFIED" },
  {
    key: "bits-pcm",
    colleges: ["bits-pilani"],
    match: /^B\.?E/i,
    qualification: "CLASS_12",
    minPercent: 75,
    requiredSubjects: ["physics", "chemistry", "mathematics"],
    notes: "Commonly published BITSAT criterion: 75% aggregate in Physics, Chemistry and Mathematics with at least 60% in each. Not yet verified for the current year.",
    status: "UNVERIFIED",
  },
  { key: "bitsat-required", colleges: ["bits-pilani"], match: /^B\.?E/i, qualification: "CLASS_12", exam: "bitsat", status: "UNVERIFIED" },
  {
    key: "iim-graduation",
    colleges: ["iim-ahmedabad", "iim-bangalore"],
    match: /^MBA/i,
    qualification: "GRADUATION",
    minPercent: 50,
    notes: "Commonly published CAT criterion: bachelor's degree with at least 50% (45% for SC, ST and PwD candidates). Not yet verified for CAT 2026.",
    status: "UNVERIFIED",
  },
  { key: "iim-cat-required", colleges: ["iim-ahmedabad", "iim-bangalore"], match: /^MBA/i, qualification: "GRADUATION", exam: "cat", status: "UNVERIFIED" },
  {
    key: "vit-pcm",
    colleges: ["vit-vellore"],
    match: /^B\.?Tech/i,
    qualification: "CLASS_12",
    minPercent: 60,
    requiredSubjects: ["physics", "chemistry", "mathematics"],
    notes: "Commonly published VITEEE criterion: 60% aggregate in PCM/PCB (50% for SC/ST and some regions). Not yet verified for the current year.",
    status: "UNVERIFIED",
  },
];

/** NIRF 2025 ranks, read from nirfindia.org on RETRIEVED. */
export const RANKINGS: { college: string; category: "Engineering" | "Management"; rank: number }[] = [
  { college: "iit-delhi", category: "Engineering", rank: 2 },
  { college: "iit-bombay", category: "Engineering", rank: 3 },
  { college: "nit-trichy", category: "Engineering", rank: 9 },
  { college: "bits-pilani", category: "Engineering", rank: 11 },
  { college: "srm-kattankulathur", category: "Engineering", rank: 14 },
  { college: "vit-vellore", category: "Engineering", rank: 16 },
  { college: "jadavpur-university", category: "Engineering", rank: 18 },
  { college: "thapar-patiala", category: "Engineering", rank: 29 },
  { college: "dtu-delhi", category: "Engineering", rank: 30 },
  { college: "kiit-bhubaneswar", category: "Engineering", rank: 36 },
  { college: "amity-noida", category: "Engineering", rank: 37 },
  { college: "manipal-mit", category: "Engineering", rank: 59 },
  { college: "psg-coimbatore", category: "Engineering", rank: 67 },
  { college: "nsut-delhi", category: "Engineering", rank: 70 },
  { college: "iim-ahmedabad", category: "Management", rank: 1 },
  { college: "iim-bangalore", category: "Management", rank: 2 },
  { college: "sibm-pune", category: "Management", rank: 11 },
  { college: "nmims-mumbai", category: "Management", rank: 24 },
  { college: "christ-university-bangalore", category: "Management", rank: 57 },
];

/**
 * Corrections to legacy identity data, confirmed by the institution's entry in the NIRF 2025
 * list. Applied only while the field still holds the legacy value, so admin edits win.
 */
export const IDENTITY_CORRECTIONS: { college: string; field: "name" | "city"; from: string; to: string }[] = [
  { college: "dtu-delhi", field: "name", from: "Delhi College of Engineering", to: "Delhi Technological University" },
  { college: "bits-pilani", field: "name", from: "BITS Pilani", to: "Birla Institute of Technology and Science, Pilani" },
  { college: "nit-trichy", field: "name", from: "National Institute of Technology Trichy", to: "National Institute of Technology Tiruchirappalli" },
  { college: "nmims-mumbai", field: "name", from: "NMIMS Mumbai", to: "SVKM's Narsee Monjee Institute of Management Studies" },
  { college: "iim-bangalore", field: "city", from: "Bangalore", to: "Bengaluru" },
  { college: "christ-university-bangalore", field: "city", from: "Bangalore", to: "Bengaluru" },
  { college: "srm-kattankulathur", field: "city", from: "Kattankulathur", to: "Chennai" },
];
