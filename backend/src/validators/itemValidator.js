import { z } from 'zod';

const allowedCategories = [
  'Electronics',
  'Wallets & Bags',
  'Keys',
  'Pets',
  'Documents',
  'Clothing & Accessories',
  'Jewelry',
  'Other',
];

// Helper to preprocess location from string/object
const locationParser = z.preprocess((val) => {
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  }
  return val;
}, z.union([
  z.object({
    type: z.literal('Point').default('Point'),
    coordinates: z
      .array(z.number())
      .length(2, 'Coordinates must be [longitude, latitude]')
      .refine(
        ([lng, lat]) => lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90,
        { message: 'Invalid longitude/latitude ranges' }
      ),
  }),
  z.array(z.number()).length(2).transform((coords) => ({
    type: 'Point',
    coordinates: coords,
  })),
]));

export const itemCreateSchema = z.object({
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(150, 'Title cannot exceed 150 characters'),
  description: z
    .string({ required_error: 'Description is required' })
    .trim()
    .min(5, 'Description must be at least 5 characters')
    .max(2000, 'Description cannot exceed 2000 characters'),
  category: z.enum([
    'Electronics',
    'Wallets & Bags',
    'Keys',
    'Pets',
    'Documents',
    'Clothing & Accessories',
    'Jewelry',
    'Other',
  ], {
    errorMap: () => ({ message: 'Invalid category selection' }),
  }),
  type: z.enum(['Lost', 'Found'], {
    errorMap: () => ({ message: 'Type must be "Lost" or "Found"' }),
  }),
  location: locationParser,
  imageUrl: z.string().optional(),
});

export const itemUpdateSchema = z.object({
  title: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().min(5).max(2000).optional(),
  category: z.enum([
    'Electronics',
    'Wallets & Bags',
    'Keys',
    'Pets',
    'Documents',
    'Clothing & Accessories',
    'Jewelry',
    'Other',
  ]).optional(),
  type: z.enum(['Lost', 'Found']).optional(),
  location: locationParser.optional(),
  status: z.enum(['Active', 'Resolved']).optional(),
  imageUrl: z.string().optional(),
});
