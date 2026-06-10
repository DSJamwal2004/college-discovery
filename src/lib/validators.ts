// src/lib/validators.ts
import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const collegeSearchSchema = z.object({
  query: z.string().optional().default(""),
  category: z.string().optional(),
  type: z.string().optional(),
  state: z.string().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  maxFees: z.coerce.number().min(0).optional(),
  sortBy: z
    .enum(["ranking", "overallRating", "avgPackage", "totalFees", "name"])
    .optional()
    .default("ranking"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("asc"),
  page: z.coerce.number().min(1).optional().default(1),
  limit: z.coerce.number().min(1).max(50).optional().default(12),
});

export const savedCollegeSchema = z.object({
  collegeId: z.string().cuid("Invalid college ID"),
});

export const savedComparisonSchema = z.object({
  collegeAId: z.string().cuid(),
  collegeBId: z.string().cuid(),
  collegeCId: z.string().cuid().optional(),
  title: z.string().max(200).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CollegeSearchInput = z.infer<typeof collegeSearchSchema>;
export type SavedCollegeInput = z.infer<typeof savedCollegeSchema>;
export type SavedComparisonInput = z.infer<typeof savedComparisonSchema>;
