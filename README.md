# 🎓 AdmitIQ — College Discovery Platform

<p align="center">

![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-blue?logo=postgresql)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-38BDF8?logo=tailwind-css)
![NextAuth](https://img.shields.io/badge/Auth-NextAuth-green)
![License](https://img.shields.io/badge/License-MIT-yellow)

</p>

A production-ready **College Discovery Platform** that enables students to explore, search, compare, and save India's leading colleges through a modern, responsive interface.

Built using **Next.js 14**, **TypeScript**, **Prisma**, **PostgreSQL**, and **NextAuth**, AdmitIQ demonstrates modern full-stack development practices including authentication, server-side rendering, REST APIs, relational database design, and responsive UI development.

---

## 🌐 Live Demo

**🚀 Production:** https://college-discovery-roan.vercel.app/

---

## 📌 Project Overview

Choosing the right college can be overwhelming due to scattered information across multiple sources. AdmitIQ centralizes essential college data into a single platform where users can:

- Search colleges instantly
- Apply advanced filters
- Compare colleges side-by-side
- View detailed placement and fee information
- Save favourite colleges
- Create an authenticated personal dashboard

The application follows modern web development practices with a scalable architecture suitable for production deployment.

---

# ✨ Features

### 🔍 Smart College Search

- Search colleges by name
- Instant filtering
- Server-side querying

### 🎯 Advanced Filtering

- State
- College Type
- Category
- Rating
- Maximum Fees
- Sorting

### 📄 Detailed College Profiles

Each college includes:

- Overview
- Courses Offered
- Placement Statistics
- Fee Structure
- Facilities
- Highlights
- Student Reviews

### ⚖️ College Comparison

Compare up to **three colleges simultaneously** with:

- Fees
- Placement
- Ratings
- Courses
- Facilities

### ❤️ Saved Colleges

Authenticated users can:

- Save favourite colleges
- Remove saved colleges
- Store college comparisons

### 🔐 Authentication

- Secure credential-based login
- Registration
- JWT sessions
- Protected routes using NextAuth

### 📱 Responsive Design

Optimized for:

- Desktop
- Tablet
- Mobile

---

# 🛠 Tech Stack

| Category | Technologies |
|-----------|--------------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| UI | React |
| Styling | Tailwind CSS |
| Authentication | NextAuth.js |
| Database | PostgreSQL (Neon) |
| ORM | Prisma |
| Validation | Zod |
| Deployment | Vercel |

---

# 📸 Screenshots

> Add screenshots after deployment.

### Home Page

![Home](screenshots/home.png)

### College Listing

![Listing](screenshots/listing.png)

### College Details

![Details](screenshots/details.png)

### Compare Colleges

![Compare](screenshots/compare.png)

### Saved Colleges

![Saved](screenshots/saved.png)

---

# 🚀 Quick Start

## Prerequisites

- Node.js 18+
- PostgreSQL Database (Neon recommended)

---

## Clone Repository

```bash
git clone <repository-url>
cd college-discovery
```

Run the setup script:

```bash
chmod +x setup.sh
./setup.sh
```

The script renames placeholder folders into valid Next.js dynamic routes.

---

## Configure Environment Variables

```bash
cp .env.example .env.local
```

Update:

```env
DATABASE_URL="postgresql://..."
NEXTAUTH_SECRET="generate using: openssl rand -base64 32"
NEXTAUTH_URL="http://localhost:3000"
```

---

## Database Setup

```bash
npx prisma db push
npm run db:seed
```

This creates:

- Database schema
- Demo colleges
- Demo user

---

## Run Development Server

```bash
npm run dev
```

Open:

```
http://localhost:3000
```

Demo account:

```
Email:
demo@example.com

Password:
demo1234
```

---

# 🏗 Architecture

## Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 14 App Router |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | NextAuth |
| Deployment | Vercel + Neon |

---

## Architecture Decisions

### App Router + Server Components

College listing and detail pages are rendered using Server Components for improved SEO and performance. Interactive components such as filters and compare functionality use Client Components.

---

### API Routes

REST APIs power:

- College search
- Authentication
- Save functionality
- Compare functionality

---

### Compare Basket

Uses **localStorage** for temporary comparison state.

---

### Validation

All requests are validated using **Zod**.

---

### Database Optimization

Frequently queried fields like ratings and placement statistics are denormalized for fast searching and sorting.

---

# 📁 Project Structure

```text
college-discovery/
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
│
├── src/
│   ├── app/
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   ├── styles/
│   └── types/
│
├── public/
├── screenshots/
├── package.json
├── next.config.js
├── tailwind.config.js
└── tsconfig.json
```

---

# 🗄 Database Model

```
User
 ├── SavedCollege
 ├── SavedComparison
 └── Review

College
 ├── Course
 ├── PlacementStat
 ├── Review
 ├── CollegeHighlight
 └── CollegeFacility
```

---

## Design Choices

- Fees stored as INR values
- Placement packages stored as raw integers
- Year-based placement statistics
- Denormalized ratings for faster querying

---

# 🌐 API Endpoints

| Method | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/colleges` | Search & list colleges |
| GET | `/api/colleges/:slug` | College details |
| GET | `/api/compare` | Compare colleges |
| POST | `/api/compare` | Save comparison |
| GET | `/api/saved` | Get saved colleges |
| POST | `/api/saved` | Save college |
| DELETE | `/api/saved` | Remove saved college |
| GET | `/api/saved/comparisons` | Saved comparisons |
| DELETE | `/api/saved/comparisons` | Delete comparison |
| POST | `/api/auth/register` | Register user |
| ANY | `/api/auth/[...nextauth]` | NextAuth handler |

---

# ☁ Deployment

## Vercel

1. Push repository to GitHub
2. Import repository into Vercel
3. Add environment variables

```
DATABASE_URL
NEXTAUTH_SECRET
NEXTAUTH_URL
```

4. Deploy

Build Command:

```bash
npx prisma generate && next build
```

---

## Database

Recommended:

- Neon PostgreSQL

After creating the database:

```bash
npx prisma db push
npm run db:seed
```

---

# 🧪 Seed Data

Running

```bash
npm run db:seed
```

creates:

- 20 Indian colleges
- Engineering & Management institutes
- Placement data
- Courses
- Facilities
- Reviews
- Highlights

Demo account:

```
Email:
demo@example.com

Password:
demo1234
```

---

# 🔮 Future Enhancements

- AI-based College Recommendation Engine
- Rank Predictor
- User-generated Reviews
- Discussion Forum
- Email Verification
- Cloudinary/Vercel Blob image uploads
- Full-text PostgreSQL search
- Admin Dashboard
- Analytics Dashboard

---

# 🤝 Contributing

Contributions are welcome.

1. Fork the repository

2. Create a feature branch

```bash
git checkout -b feature-name
```

3. Commit changes

```bash
git commit -m "Add feature"
```

4. Push branch

```bash
git push origin feature-name
```

5. Open a Pull Request

---

# 📄 License

This project is licensed under the MIT License.

---

# 👨‍💻 Developer

**Devansh Singh Jamwal**

- GitHub: https://github.com/DSJamwal2004
- LinkedIn: https://www.linkedin.com/in/devansh-singh-jamwal-11044629b/
- Live Demo: https://college-discovery-roan.vercel.app/

---

⭐ If you found this project useful, consider giving it a star on GitHub!
