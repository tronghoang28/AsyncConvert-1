import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Conversion request schema
export const codeConversionRequestSchema = z.object({
  originalCode: z.string().min(1, "Code không được để trống"),
  filename: z.string().optional(),
  options: z.object({
    preserveComments: z.boolean().default(true),
    addErrorHandling: z.boolean().default(true),
    useSessionContext: z.boolean().default(true)
  }).optional()
});

// Conversion result schema
export const codeConversionResultSchema = z.object({
  success: z.boolean(),
  convertedCode: z.string().optional(),
  stats: z.object({
    totalFunctions: z.number(),
    convertedFunctions: z.number(),
    successRate: z.number(),
    conversionTime: z.number(),
    issuesFound: z.number()
  }),
  errors: z.array(z.object({
    line: z.number(),
    message: z.string(),
    severity: z.enum(['error', 'warning', 'info'])
  })).optional(),
  warnings: z.array(z.string()).optional()
});

export type CodeConversionRequest = z.infer<typeof codeConversionRequestSchema>;
export type CodeConversionResult = z.infer<typeof codeConversionResultSchema>;

// Keep original user schema for potential future use
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
