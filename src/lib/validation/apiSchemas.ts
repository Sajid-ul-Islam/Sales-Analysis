import { z } from 'zod';

/**
 * Shared Zod v4 request validation schemas for write & AI API endpoints.
 */

export const lakehousePartitionPostSchema = z.object({
  month: z
    .string()
    .trim()
    .regex(/^\d{4}[-_]\d{1,2}$/, 'Valid month format (YYYY-MM) is required'),
  orders: z.array(z.record(z.string(), z.unknown())),
});

export const lakehouseExportPostSchema = z.object({
  orders: z.array(z.record(z.string(), z.unknown())),
  filename: z.string().trim().max(180).optional(),
});

export const byokTestPostSchema = z.object({
  apiKey: z.string().optional().default(''),
  provider: z.enum(['gemini', 'openai', 'anthropic', 'openrouter']).optional(),
  model: z.string().trim().max(120).optional(),
});

export const predictRiskPostSchema = z.object({
  order: z
    .object({
      orderId: z.union([z.string(), z.number()]).optional(),
      customerName: z.string().optional(),
      phone: z.string().optional(),
      city: z.string().optional(),
      address: z.string().optional(),
      customerNote: z.string().optional(),
      orderAmount: z.union([z.number(), z.string()]).optional(),
      items: z.array(z.record(z.string(), z.unknown())).optional(),
    })
    .passthrough(),
});

export const authLoginPostSchema = z.object({
  mode: z.string().optional(),
  passcode: z.string().optional(),
  username: z.string().optional(),
  password: z.string().optional(),
  rememberMe: z.boolean().optional(),
});
