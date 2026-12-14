import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { log } from "@/lib/logger";

const credentials = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(200) });

// A real bcrypt hash of a random string: comparing against it keeps response time constant for unknown emails.
const DUMMY_HASH = "$2a$12$QJDPNS.52UxXcehDxhyF1OQKfVR.pgvi2yvruNjS2H5Sr9unFthqa";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: { email: { label: "Email", type: "email" }, password: { label: "Password", type: "password" } },
      async authorize(raw) {
        const parsed = credentials.safeParse(raw);
        if (!parsed.success) return null;
        const email = parsed.data.email.toLowerCase();
        const limited = await rateLimit(`login:${email}`, 10, 15 * 60);
        if (!limited.ok) {
          log.warn("auth.login_rate_limited");
          throw new Error("Too many attempts. Try again in a few minutes.");
        }
        const user = await db.user.findUnique({ where: { email } });
        const ok = await bcrypt.compare(parsed.data.password, user?.password ?? DUMMY_HASH);
        if (!user || !user.password || !ok) return null;
        return { id: user.id, email: user.email, name: user.name, image: user.image, role: user.role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role ?? "STUDENT";
      }
      return token;
    },
    async session({ session, token }) {
      if (token?.id) session.user.id = token.id as string;
      // Display hint only: every admin route and page re-reads the role from the database.
      session.user.role = (token.role as string) ?? "STUDENT";
      return session;
    },
  },
};

declare module "next-auth" {
  interface Session {
    user: { id: string; role?: string; name?: string | null; email?: string | null; image?: string | null };
  }
}
