import { zValidator } from '@hono/zod-validator';
import type { ValidationTargets } from 'hono';
import * as z from 'zod';
import { ApiError } from '../errors';

/** zod validation for params, query and body, answering 400 with field-level details. */
export const validate = <Target extends keyof ValidationTargets, Schema extends z.ZodType>(
  target: Target,
  schema: Schema,
) =>
  zValidator(target, schema, (result) => {
    if (result.success) return;
    const { formErrors, fieldErrors } = z.flattenError(result.error);
    const details: Record<string, string[]> = {};
    for (const [field, messages] of Object.entries(fieldErrors)) {
      if (Array.isArray(messages) && messages.length > 0) details[field] = messages;
    }
    if (formErrors.length > 0) details._ = formErrors;
    throw new ApiError(400, 'invalid_input', 'Some details are not valid.', { details });
  });
