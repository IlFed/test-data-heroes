import { z } from 'zod';

/** Validates HH:mm format with valid hour (00-23) and minute (00-59) ranges */
const timeString = z
  .string()
  .regex(/^\d{2}:\d{2}$/, 'Must be in HH:mm format')
  .refine((val) => {
    const [h, m] = val.split(':').map(Number);
    return h >= 0 && h <= 23 && m >= 0 && m <= 59;
  }, 'Invalid time value');

/** Validation schema for POST /users/:id/preferences */
export const updatePreferencesSchema = z.object({
  preferences: z
    .array(
      z.object({
        notificationType: z.string().min(1).max(50),
        channel: z.string().min(1).max(20),
        enabled: z.boolean(),
      }),
    )
    .optional(),
  quietHours: z
    .object({
      startTime: timeString,
      endTime: timeString,
      timezone: z.string().min(1).max(50),
    })
    .nullable()
    .optional(),
});

export type UpdatePreferencesBody = z.infer<typeof updatePreferencesSchema>;

