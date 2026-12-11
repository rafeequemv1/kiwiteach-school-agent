import { describe, expect, it } from 'vitest';
import { parseRoster } from './parse-roster';

describe('parseRoster', () => {
  it('reads tab-separated rows with a header in any order', () => {
    const text = 'Roll No\tStudent Name\tEmail\n12\tAsha Rao\tasha@example.com\n13\tVikram S\t\n';
    expect(parseRoster(text)).toEqual([
      { name: 'Asha Rao', rollNumber: '12', email: 'asha@example.com', phone: '' },
      { name: 'Vikram S', rollNumber: '13', email: '', phone: '' },
    ]);
  });

  it('reads headerless CSV as name, roll, email, phone', () => {
    expect(parseRoster('"Meera K",7,meera@example.com,98450 00000')).toEqual([
      { name: 'Meera K', rollNumber: '7', email: 'meera@example.com', phone: '98450 00000' },
    ]);
  });

  it('moves a stray email and drops rows without a name', () => {
    expect(parseRoster('Ravi\travi@example.com\n\t5\n')).toEqual([
      { name: 'Ravi', rollNumber: '', email: 'ravi@example.com', phone: '' },
    ]);
  });

  it('drops an invalid email rather than failing the import', () => {
    expect(parseRoster('Name,Email\nLata,not-an-email')[0]?.email).toBe('');
  });
});
