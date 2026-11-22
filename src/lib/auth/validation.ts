import { z } from 'zod';

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(256),
  fullName: z.string().trim().max(100).optional(),
  kind: z.enum(['login', 'register']),
  next: z.string().optional(),
}).superRefine((value, context) => {
  if (value.kind !== 'register') return;
  if (value.password.length < 8) context.addIssue({ code: 'custom', message: 'Use at least eight characters for your password.' });
  if (!value.fullName || value.fullName.length < 2) context.addIssue({ code: 'custom', message: 'Enter your full name.' });
});
