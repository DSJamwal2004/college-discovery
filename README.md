# AdmitIQ — College Discovery Platform

A production-grade MVP for discovering, comparing, and saving India's top colleges.
Built as a full-stack internship assignment.

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- A PostgreSQL database (Neon, Railway, Render, or local)

### 1. Clone and set up folder names

```bash
git clone <repo>
cd college-discovery
chmod +x setup.sh
./setup.sh
```

The setup script renames placeholder directories to proper Next.js dynamic route names (`[slug]`, `[...nextauth]`).

### 2. Environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local`:
```
DATABASE_URL="postgresql://..."
NEXTAUTH_SECRET="generate with: openssl rand -base64 32"
NEXTAUTH_URL="http://localhost:3000"
```

### 3. Database setup

```bash
npx prisma db push        # Apply schema to your DB
npm run db:seed           # Seed 20 colleges + demo user
```

### 4. Run locally

```bash
npm run dev
```

Visit http://localhost:3000

**Demo account:** `demo@example.com` / `demo1234`

---

## 🏗️ Architecture

### Stack
| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14 App Router |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Database | PostgreSQL (Neon recommended) |
| ORM | Prisma |
| Auth | NextAuth v4 (JWT + credentials) |
| Deployment | Vercel (app) + Neon (DB) |

### Key Decisions

**App Router + Server Components** — College listing and detail pages are fully server-rendered for SEO and performance. Client Components are used only where interactivity is required (search filters, compare bar, auth forms).

**API Routes for data, Server Actions for mutations** — Search/filter goes through `GET /api/colleges` with proper HTTP caching headers. Saves/auth go through Server Actions patterns (POST/DELETE API routes called from client).

**Compare basket in localStorage** — The compare feature maintains state client-side (no DB roundtrip needed for ephemeral selection). Only finalized comparisons are persisted to the DB for authenticated users.

**Zod for validation everywhere** — All API inputs are validated with Zod schemas defined in `src/lib/validators.ts`. The same schemas are reused client-side for form validation.

**Denormalized rating fields** — `overallRating`, `avgPackage`, etc. are stored on the `College` model for fast listing/sorting without joins. They'd be recomputed periodically in a production system.

---

## 📁 File Structure

```
college-discovery/
├── prisma/
│   ├── schema.prisma          # Full data model
│   └── seed.ts                # 20 Indian colleges + demo user
│
├── src/
│   ├── app/
│   │   ├── layout.tsx                 # Root layout, fonts, providers
│   │   ├── page.tsx                   # Homepage (server)
│   │   ├── not-found.tsx              # 404 page
│   │   │
│   │   ├── colleges/
│   │   │   ├── page.tsx               # Listing page (server + search)
│   │   │   └── [slug]/
│   │   │       ├── page.tsx           # Detail page (server, generates static)
│   │   │       └── CollegeDetailClient.tsx  # Tabs, save button (client)
│   │   │
│   │   ├── compare/
│   │   │   └── page.tsx               # Side-by-side compare (client)
│   │   │
│   │   ├── login/page.tsx             # Credentials sign in
│   │   ├── register/page.tsx          # Account creation
│   │   ├── saved/page.tsx             # Saved colleges + comparisons
│   │   │
│   │   └── api/
│   │       ├── auth/
│   │       │   ├── [...nextauth]/route.ts  # NextAuth handler
│   │       │   └── register/route.ts       # POST /api/auth/register
│   │       ├── colleges/
│   │       │   ├── route.ts           # GET /api/colleges (search + paginate)
│   │       │   └── [slug]/route.ts    # GET /api/colleges/:slug
│   │       ├── compare/route.ts       # GET (fetch), POST (save)
│   │       └── saved/
│   │           ├── route.ts           # GET, POST, DELETE saved colleges
│   │           └── comparisons/route.ts  # GET, DELETE saved comparisons
│   │
│   ├── components/
│   │   ├── ui/index.tsx               # Button, Badge, Card, Input, etc.
│   │   ├── layout/
│   │   │   ├── Navbar.tsx             # Sticky nav with auth state
│   │   │   └── Footer.tsx
│   │   ├── college/
│   │   │   ├── CollegeCard.tsx        # Card + skeleton variant
│   │   │   ├── CollegeGrid.tsx        # Grid with pagination, save logic
│   │   │   └── SearchFilters.tsx      # Sidebar filters (URL state)
│   │   ├── compare/
│   │   │   └── CompareBar.tsx         # Floating compare basket
│   │   └── auth/
│   │       └── SessionProvider.tsx    # NextAuth provider wrapper
│   │
│   ├── hooks/
│   │   └── useCompare.ts              # Compare basket (localStorage)
│   │
│   ├── lib/
│   │   ├── db.ts                      # Prisma client singleton
│   │   ├── auth.ts                    # NextAuth options
│   │   ├── utils.ts                   # Formatting, cn(), helpers
│   │   └── validators.ts              # Zod schemas
│   │
│   ├── types/
│   │   └── index.ts                   # TypeScript types + next-auth augmentation
│   │
│   └── styles/
│       └── globals.css                # Tailwind directives + scrollbar
│
├── .env.example
├── next.config.js
├── tailwind.config.js
├── tsconfig.json
└── package.json
```

---

## 🗄️ Data Model

```
User ─────────────────────────────────────────────
  ├── SavedCollege[] → College
  ├── SavedComparison[] → College (A, B, C)
  └── Review[]

College ──────────────────────────────────────────
  ├── Course[]               (degrees offered)
  ├── PlacementStat[]        (year-wise placement data)
  ├── Review[]               (student reviews)
  ├── CollegeHighlight[]     (key stats cards)
  └── CollegeFacility[]      (available amenities)
```

Key design choices:
- Fees stored in **INR absolute values** (not LPA) to allow consistent range filtering
- Package stored in **raw values** (12 LPA = 1200000) for int arithmetic
- `PlacementStat` is year-keyed with a unique constraint on `(collegeId, year)`
- Ratings on `College` are **denormalized** for fast listing queries

---

## 🌐 API Routes

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/colleges` | List + search (query, category, type, state, minRating, maxFees, sortBy, page) |
| GET | `/api/colleges/:slug` | Full college detail with all relations |
| GET | `/api/compare?id=&id=` | Fetch 2–3 colleges for comparison |
| POST | `/api/compare` | Save a comparison (auth required) |
| GET | `/api/saved` | Get user's saved colleges (auth required) |
| POST | `/api/saved` | Save a college (auth required) |
| DELETE | `/api/saved?collegeId=` | Unsave a college (auth required) |
| GET | `/api/saved/comparisons` | Get saved comparisons (auth required) |
| DELETE | `/api/saved/comparisons?id=` | Delete a saved comparison (auth required) |
| POST | `/api/auth/register` | Register new user |
| ANY | `/api/auth/[...nextauth]` | NextAuth handler |

---

## ☁️ Deployment

### Vercel (recommended)

1. Push to GitHub
2. Import repo in [vercel.com](https://vercel.com)
3. Add environment variables:
   - `DATABASE_URL`
   - `NEXTAUTH_SECRET`
   - `NEXTAUTH_URL` → your production URL
4. Deploy

### Database (Neon — recommended)

1. Create project at [neon.tech](https://neon.tech) (free tier works)
2. Copy connection string to `DATABASE_URL`
3. Run `npx prisma db push` from your local machine (or via Vercel build command)
4. Run `npm run db:seed` once

### Build command for Vercel
```
npx prisma generate && next build
```

---

## 🧪 Seed Data

Running `npm run db:seed` creates:
- **20 colleges** across Engineering and Management categories
- Colleges include: IIT Bombay, IIT Delhi, BITS Pilani, NIT Trichy, IIM Ahmedabad, IIM Bangalore, VIT, Manipal, SIBM Pune, SRM, NMIMS, DTU, PICT, PSG Tech, Thapar, Amity, Christ University, Jadavpur, NSUT, KIIT
- Each college has: courses, placement stats (2023–2024), highlights, facilities
- **Demo user**: `demo@example.com` / `demo1234` with sample reviews

---

## 🔮 Future Enhancements

- **Q&A/Discussion**: Add `Question` + `Answer` models per college
- **Predictor Tool**: JEE/CAT rank → predicted college list via cutoff data
- **Reviews by logged-in users**: Add a review form on the detail page
- **Image uploads**: Vercel Blob or Cloudinary for college logos/cover images
- **Full-text search**: Postgres `tsvector` / Typesense for better search
- **Email verification**: Add to registration flow with Resend
- **Admin panel**: Simple Next.js route group for managing college data
