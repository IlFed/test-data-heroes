import { z } from 'zod';

/** Validation schema for POST /evaluate */
export const evaluateSchema = z.object({
  userId: z.string().min(1),
  notificationType: z.string().min(1).max(50),
  channel: z.string().min(1).max(20),
  region: z.string().min(1).max(20),
  datetime: z.string().datetime({ message: 'Must be a valid ISO 8601 datetime' }),
});

export type EvaluateBody = z.infer<typeof evaluateSchema>;
