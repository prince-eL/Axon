import { z } from 'zod';
import { AppError } from './errors.js';

export function parseInput<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
): z.infer<Schema> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const field = firstIssue?.path.join('.') || 'input';
    throw new AppError(
      400,
      'VALIDATION_FAILED',
      `${field}: ${firstIssue?.message ?? 'is invalid'}`,
    );
  }
  return result.data;
}

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.]{3,30}$/, '3-30 characters: letters, numbers, dot or underscore');

export const passwordSchema = z.string().min(10, 'must be at least 10 characters').max(128);
export const passkeySchema = z.string().min(8, 'must be at least 8 characters').max(128);
export const idSchema = z.uuid();
