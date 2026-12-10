// Shared helpers: Postgres column types (as Supabase's API reports them) to
// SQLite/D1 types, CREATE TABLE text, and SQL literals for row values.

/** Postgres format -> SQLite column type. JSON and arrays are stored as JSON text. */
export function sqliteType(format) {
  if (/^(integer|bigint|smallint)$/.test(format)) return 'INTEGER';
  if (/^(numeric|real|double precision)$/.test(format)) return 'REAL';
  if (format === 'boolean') return 'INTEGER';
  return 'TEXT';
}

export const quoteId = (name) => `"${name.replaceAll('"', '""')}"`;

export function createTable(name, info, { foreignKeys = {} } = {}) {
  const lines = info.columns.map((c) => {
    const type = sqliteType(c.format);
    let line = `  ${quoteId(c.name)} ${type}`;
    if (c.required) line += ' NOT NULL';
    if (c.format === 'boolean') line += ` CHECK (${quoteId(c.name)} IN (0, 1))`;
    if (/^(jsonb?|ARRAY)$/.test(c.format) || c.format.endsWith('[]')) {
      line += ` CHECK (${quoteId(c.name)} IS NULL OR json_valid(${quoteId(c.name)}))`;
    }
    const fk = foreignKeys[c.name];
    if (fk) line += ` REFERENCES ${fk}`;
    return line;
  });
  lines.push(`  PRIMARY KEY (${info.primaryKey.map(quoteId).join(', ')})`);
  return `CREATE TABLE ${quoteId(name)} (\n${lines.join(',\n')}\n) STRICT;`;
}

/** A row value as it is stored in D1. */
export function toCell(value, format) {
  if (value === null || value === undefined) return null;
  if (format === 'boolean') return value ? 1 : 0;
  if (typeof value === 'object') return JSON.stringify(value);
  if (sqliteType(format) === 'TEXT' && typeof value !== 'string') return JSON.stringify(value);
  return value;
}

export function literal(cell) {
  if (cell === null) return 'NULL';
  if (typeof cell === 'number') {
    if (!Number.isFinite(cell)) throw new Error(`not a finite number: ${cell}`);
    return String(cell);
  }
  return `'${String(cell).replaceAll("'", "''")}'`;
}
