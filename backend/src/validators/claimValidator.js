import { z } from 'zod';

export const claimCreateSchema = z.object({
  item: z
    .string({ required_error: 'Item ID is required' })
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid Item ID format'),
  message: z
    .string({ required_error: 'Claim message is required' })
    .trim()
    .min(5, 'Message must be at least 5 characters')
    .max(1000, 'Message cannot exceed 1000 characters'),
});

export const claimUpdateSchema = z.object({
  status: z.enum(['Approved', 'Rejected'], {
    errorMap: () => ({ message: 'Status must be either Approved or Rejected' }),
  }),
});
