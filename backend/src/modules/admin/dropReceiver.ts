import { z } from 'zod';

export const dropReceiverSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(30)
      .regex(/^[\p{L}\p{M} .'-]+$/u, 'Enter an authorized receiver name'),
    mobile: z
      .string()
      .trim()
      .transform((value) => value.replace(/[\s()-]/g, ''))
      .pipe(
        z
          .string()
          .regex(/^(?:\+91)?[6-9]\d{9}$/, 'Enter an Indian mobile number')
          .transform((value) => '+91' + value.slice(-10)),
      ),
    staffId: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[a-zA-Z0-9_. /-]+$/),
    designation: z.string().trim().min(2).max(80),
    active: z.boolean(),
  })
  .strict();
