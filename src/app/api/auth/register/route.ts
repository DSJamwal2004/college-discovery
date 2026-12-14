import bcrypt from "bcryptjs";
import { z } from "zod";
import { ok, body, route, limit, clientIp, ApiError } from "@/server/http";
import { db } from "@/lib/db";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8, "Use at least 8 characters").max(128),
});

export const POST = route("auth.register", async (req) => {
  await limit(`register:${clientIp(req)}`, 5, 3600);
  const { name, email, password } = await body(req, schema);
  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) throw new ApiError(409, "conflict", "This email cannot be used to create an account. If it is yours, sign in instead.");
  const user = await db.user.create({ data: { name, email, password: await bcrypt.hash(password, 12) }, select: { id: true, name: true, email: true } });
  return ok(user, { status: 201 });
});
