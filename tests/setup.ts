// Shared test setup: session and cookie mocks so route handlers can be called directly.
import { vi } from "vitest";

export const session: { userId: string | null } = { userId: null };
export const cookieJar = new Map<string, string>();

vi.mock("next-auth", async (orig) => ({
  ...(await orig<typeof import("next-auth")>()),
  getServerSession: vi.fn(async () => (session.userId ? { user: { id: session.userId } } : null)),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined),
    set: (name: string, value: string) => void cookieJar.set(name, value),
  }),
}));
