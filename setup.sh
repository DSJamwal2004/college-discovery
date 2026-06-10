#!/bin/bash
# setup.sh — Run after cloning to fix dynamic route folder names and install deps
# The zip ships with placeholder folder names (slug, nextauth, id)
# because some systems can't handle brackets in paths.
# This script renames them to proper Next.js dynamic route conventions.

set -e

echo "🔧 Setting up AdmitIQ..."

# 1. Rename placeholder dirs to proper Next.js dynamic segment names
cd src/app

# [slug] for college detail
if [ -d "colleges/slug" ]; then
  mv colleges/slug "colleges/[slug]"
  echo "✅ Renamed colleges/slug → colleges/[slug]"
fi

# [...nextauth] for NextAuth catch-all
if [ -d "api/auth/nextauth" ]; then
  mv api/auth/nextauth "api/auth/[...nextauth]"
  echo "✅ Renamed api/auth/nextauth → api/auth/[...nextauth]"
fi

# [id] for college detail API (actually [slug])
if [ -d "api/colleges/id" ]; then
  mv api/colleges/id "api/colleges/[slug]"
  echo "✅ Renamed api/colleges/id → api/colleges/[slug]"
fi

cd ../..

# 2. Install dependencies
echo "📦 Installing dependencies..."
npm install

# 3. Generate Prisma client
echo "⚙️  Generating Prisma client..."
npx prisma generate

echo ""
echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "  1. Copy .env.example to .env.local"
echo "  2. Fill in DATABASE_URL and NEXTAUTH_SECRET"
echo "  3. Run: npx prisma db push"
echo "  4. Run: npm run db:seed"
echo "  5. Run: npm run dev"
echo ""
echo "Demo login: demo@example.com / demo1234"
