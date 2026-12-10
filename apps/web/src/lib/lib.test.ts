import { ApiCallError } from '@kiwiteach/shared';
import { describe, expect, it } from 'vitest';
import { errorMessage, t } from '../i18n';
import { shouldRetry } from './api';
import { slugify } from './slug';

describe('slugify', () => {
  it('suggests a web address from a school name', () => {
    expect(slugify("St. Mary's Convent School")).toBe('st-marys-convent-school');
    expect(slugify('  Délhi   Public School!! ')).toBe('delhi-public-school');
    expect(slugify('सरस्वती विद्या मंदिर')).toBe('');
    expect(slugify('a'.repeat(60))).toHaveLength(48);
  });
});

describe('i18n', () => {
  it('fills placeholders and maps API error codes', () => {
    expect(t('createSchool.created', { name: 'Alpha' })).toBe('Alpha is ready.');
    expect(errorMessage('slug_taken')).toBe(t('error.slug_taken'));
    expect(errorMessage('no_such_code')).toBeNull();
  });
});

describe('shouldRetry', () => {
  it('retries server and network failures, never client errors', () => {
    expect(shouldRetry(0, new ApiCallError(503, 'db_timeout', 'x'))).toBe(true);
    expect(shouldRetry(0, new TypeError('Failed to fetch'))).toBe(true);
    expect(shouldRetry(0, new ApiCallError(403, 'forbidden', 'x'))).toBe(false);
    expect(shouldRetry(2, new ApiCallError(503, 'db_timeout', 'x'))).toBe(false);
  });
});
