import type {
  KyselyPlugin,
  OperationNode,
  PluginTransformQueryArgs,
  PluginTransformResultArgs,
  QueryResult,
  RootOperationNode,
  UnknownRow,
} from 'kysely';

/**
 * Tenant guard: D1 has no row-level security, so every query the API sends
 * through `createDb()` is inspected before it is compiled. A query is refused
 * unless each school-owned table it touches is pinned, in its WHERE clause or
 * its own JOIN condition, to the request's school or user:
 *
 *   memberships m ... where m.school_id = <this school>        reads and writes
 *   memberships m ... where m.user_id = <this user>            reads only
 *   users p join memberships m on p.id = m.user_id (m pinned)   reads through a pinned row
 *
 * Writes to a table that has a school column must be pinned to the school.
 * Shared exam content (past papers, mock tests) is public: anyone may read it
 * and nobody may write it through the API. The question bank is licensed: a
 * question is readable only through its chapter, a collection the school may
 * use (school_question_banks, pinned to the school), and nobody writes it here.
 * Key columns can never be updated. Raw SQL statements, unknown tables and
 * the sign-in tables are refused outright. The rules are deliberately strict:
 * a query the guard cannot prove safe fails, loudly, in tests.
 */

export interface TenantScope {
  userId: string;
  /** Set only after the user's membership and permission were checked. */
  schoolId?: string;
}

export class TenantGuardError extends Error {
  override name = 'TenantGuardError';
}

interface Via {
  column: string;
  through: string;
  throughColumn: string;
}

interface Rule {
  school?: readonly string[];
  user?: readonly string[];
  via?: readonly Via[];
  /** Readable by everyone, writable by no one (shared exam content). */
  public?: true;
  /** Never written through the API (licensed content, grants made by operators). */
  readOnly?: true;
  /** Columns that identify the owner; never updatable. */
  keys: readonly string[];
}

const SCHOOL_OWNED: Rule = { school: ['school_id'], keys: ['school_id'] };
const PUBLIC_CONTENT: Rule = { public: true, keys: [] };
/** Question bank content: readable only through a collection the school may use. */
const licensed = (column: string, through: string, throughColumn: string): Rule => ({
  via: [{ column, through, throughColumn }],
  readOnly: true,
  keys: [],
});

const RULES: Readonly<Record<string, Rule>> = {
  users: {
    user: ['id'],
    via: [{ column: 'id', through: 'memberships', throughColumn: 'user_id' }],
    keys: ['id', 'email'],
  },
  schools: {
    school: ['id'],
    user: ['created_by'],
    via: [{ column: 'id', through: 'memberships', throughColumn: 'school_id' }],
    keys: ['id', 'created_by'],
  },
  memberships: { school: ['school_id'], user: ['user_id'], keys: ['school_id', 'user_id'] },
  audit_log: SCHOOL_OWNED,
  ai_budgets: SCHOOL_OWNED,
  ai_spend: SCHOOL_OWNED,
  ai_usage: SCHOOL_OWNED,
  pyq_questions_neet: PUBLIC_CONTENT,
  b2c_mock_databases: PUBLIC_CONTENT,
  b2c_mock_tests: PUBLIC_CONTENT,
  b2c_mock_test_questions: PUBLIC_CONTENT,
  b2c_mock_test_reports: { user: ['user_id'], keys: ['id', 'user_id', 'mock_test_id'] },
  // Which collections each school may use: granted by operators, never by the API.
  question_bank_grants: { school: ['school_id'], readOnly: true, keys: ['school_id', 'kb_id'] },
  // View: the grants plus the catalog collections every school may use.
  school_question_banks: { school: ['school_id'], readOnly: true, keys: ['school_id', 'kb_id'] },
  knowledge_bases: licensed('id', 'school_question_banks', 'kb_id'),
  chapters: licensed('kb_id', 'school_question_banks', 'kb_id'),
  question_bank_neet: licensed('chapter_id', 'chapters', 'id'),
};

const QUERY_KINDS = new Set([
  'SelectQueryNode',
  'InsertQueryNode',
  'UpdateQueryNode',
  'DeleteQueryNode',
]);

type AnyNode = OperationNode & Record<string, unknown>;

interface Source {
  table: string;
  alias: string;
  rule: Rule;
  /** Conditions that restrict this source's rows. */
  conditions: AnyNode[];
}

function as(node: unknown): AnyNode | undefined {
  return node && typeof node === 'object' && typeof (node as AnyNode).kind === 'string'
    ? (node as AnyNode)
    : undefined;
}

function identifier(node: unknown): string | undefined {
  const n = as(node);
  return n?.kind === 'IdentifierNode' ? (n.name as string) : undefined;
}

function conjuncts(node: unknown): AnyNode[] {
  const n = as(node);
  if (!n) return [];
  if (n.kind === 'AndNode') return [...conjuncts(n.left), ...conjuncts(n.right)];
  if (n.kind === 'ParensNode') return conjuncts(n.node);
  return [n];
}

/** A table (optionally aliased) in FROM, JOIN, UPDATE or INSERT INTO. */
function tableOf(node: unknown): { table: string; alias: string } | 'derived' {
  let n = as(node);
  let alias: string | undefined;
  if (n?.kind === 'AliasNode') {
    alias = identifier(n.alias);
    n = as(n.node);
    if (n && QUERY_KINDS.has(n.kind)) return 'derived'; // checked on its own
  }
  if (n?.kind !== 'TableNode') throw new TenantGuardError(`Unsupported table source: ${n?.kind}`);
  const schemable = as(n.table);
  if (schemable?.schema) throw new TenantGuardError('Schema-qualified tables are not allowed.');
  const table = identifier(schemable?.identifier);
  if (!table) throw new TenantGuardError('Unreadable table name.');
  return { table, alias: alias ?? table };
}

function sourceFor(node: unknown, conditions: AnyNode[]): Source | undefined {
  const t = tableOf(node);
  if (t === 'derived') return undefined;
  const rule = RULES[t.table];
  if (!rule) throw new TenantGuardError(`Table "${t.table}" is not reachable from the API.`);
  return { ...t, rule, conditions };
}

function sourcesOf(query: AnyNode): Source[] {
  const where = conjuncts(as(query.where)?.where);
  const sources: (Source | undefined)[] = [];
  const fromNodes: unknown[] = [];
  if (query.kind === 'UpdateQueryNode') fromNodes.push(query.table);
  if (query.kind === 'InsertQueryNode') fromNodes.push(query.into);
  fromNodes.push(...((as(query.from)?.froms as unknown[]) ?? []));
  for (const from of fromNodes) sources.push(sourceFor(from, where));
  for (const join of (query.joins as AnyNode[] | undefined) ?? []) {
    sources.push(sourceFor(join.table, [...where, ...conjuncts(as(join.on)?.on)]));
  }
  if (query.using) throw new TenantGuardError('DELETE ... USING is not supported.');
  return sources.filter((s): s is Source => s !== undefined);
}

/** The column a reference names, if it can only mean `source`. */
function columnOn(node: unknown, source: Source, sourceCount: number): string | undefined {
  const n = as(node);
  if (n?.kind !== 'ReferenceNode') return undefined;
  const column = as(n.column);
  if (column?.kind !== 'ColumnNode') return undefined;
  const table = n.table ? identifier(as(as(n.table)?.table)?.identifier) : undefined;
  if (table === undefined ? sourceCount !== 1 : table !== source.alias) return undefined;
  return identifier(column.column);
}

function isEquals(node: AnyNode): boolean {
  return node.kind === 'BinaryOperationNode' && as(node.operator)?.operator === '=';
}

class Checker {
  constructor(private readonly scope: TenantScope) {}

  /** The scope values a source may be pinned to, by column. */
  private pins(rule: Rule, write: boolean): [string, string][] {
    const { schoolId, userId } = this.scope;
    const school = schoolId
      ? (rule.school ?? []).map((c) => [c, schoolId] as [string, string])
      : [];
    const user = (rule.user ?? []).map((c) => [c, userId] as [string, string]);
    if (write) return rule.school ? school : user;
    return [...school, ...user];
  }

  private pinnedDirectly(source: Source, count: number, write: boolean): boolean {
    const pins = this.pins(source.rule, write);
    return source.conditions.some((c) => {
      if (!isEquals(c)) return false;
      for (const [ref, value] of [
        [c.leftOperand, c.rightOperand],
        [c.rightOperand, c.leftOperand],
      ]) {
        const column = columnOn(ref, source, count);
        const v = as(value);
        if (column && v?.kind === 'ValueNode') {
          if (pins.some(([col, expected]) => col === column && v.value === expected)) return true;
        }
      }
      return false;
    });
  }

  private pinnedVia(source: Source, sources: Source[], pinned: Set<Source>): boolean {
    return (source.rule.via ?? []).some((via) =>
      sources.some(
        (other) =>
          other.table === via.through &&
          pinned.has(other) &&
          source.conditions.some((c) => {
            if (!isEquals(c)) return false;
            const count = sources.length;
            const a = [
              columnOn(c.leftOperand, source, count),
              columnOn(c.rightOperand, other, count),
            ];
            const b = [
              columnOn(c.rightOperand, source, count),
              columnOn(c.leftOperand, other, count),
            ];
            return [a, b].some(([s, o]) => s === via.column && o === via.throughColumn);
          }),
      ),
    );
  }

  checkQuery(query: AnyNode): void {
    const write = query.kind !== 'SelectQueryNode';
    if (query.kind === 'InsertQueryNode') {
      this.checkInsert(query);
      return;
    }
    const sources = sourcesOf(query);
    const shared = sources.find((s) => s.rule.public || s.rule.readOnly);
    if (write && shared) throw new TenantGuardError(`"${shared.table}" is read-only.`);
    const pinned = new Set(
      sources.filter((s) => s.rule.public || this.pinnedDirectly(s, sources.length, write)),
    );
    // Reads may chain: a row pinned through a row that is itself pinned through another.
    for (let grew = !write; grew; ) {
      grew = false;
      for (const source of sources) {
        if (!pinned.has(source) && this.pinnedVia(source, sources, pinned)) {
          pinned.add(source);
          grew = true;
        }
      }
    }
    for (const source of sources) {
      if (pinned.has(source)) continue;
      throw new TenantGuardError(
        `Query on "${source.table}" is not limited to this ${this.scope.schoolId ? 'school' : 'user'}.`,
      );
    }
    if (query.kind === 'UpdateQueryNode') {
      const target = sources[0];
      this.checkUpdates(target?.rule, query.updates);
    }
  }

  private checkUpdates(rule: Rule | undefined, updates: unknown): void {
    for (const update of (updates as AnyNode[] | undefined) ?? []) {
      const column = identifier(as(update.column)?.column);
      if (!column || rule?.keys.includes(column)) {
        throw new TenantGuardError(`Column "${column ?? '?'}" cannot be updated.`);
      }
    }
  }

  private checkInsert(query: AnyNode): void {
    const target = tableOf(query.into);
    if (target === 'derived') throw new TenantGuardError('Unsupported insert target.');
    const rule = RULES[target.table];
    if (!rule) throw new TenantGuardError(`Table "${target.table}" is not reachable from the API.`);
    if (rule.public || rule.readOnly) {
      throw new TenantGuardError(`"${target.table}" is read-only.`);
    }
    const columns = ((query.columns as AnyNode[] | undefined) ?? []).map((c) =>
      identifier(c.column),
    );
    const values = as(query.values);
    if (values?.kind !== 'ValuesNode') {
      throw new TenantGuardError('Inserts must use VALUES, not a query or defaults.');
    }
    const pins = this.pins(rule, true);
    for (const row of values.values as AnyNode[]) {
      const cells: unknown[] =
        row.kind === 'PrimitiveValueListNode'
          ? (row.values as unknown[])
          : (row.values as AnyNode[]).map((v) => (v.kind === 'ValueNode' ? v.value : v));
      const ok = pins.some(([column, expected]) => cells[columns.indexOf(column)] === expected);
      if (!ok) {
        throw new TenantGuardError(`Insert into "${target.table}" is not limited to this school.`);
      }
    }
    const onConflict = as(query.onConflict);
    if (onConflict) this.checkUpdates(rule, onConflict.updates);
  }
}

/** Every query node in the tree, outermost first. Literal values are not searched. */
function queriesIn(node: unknown, found: AnyNode[] = []): AnyNode[] {
  if (Array.isArray(node)) {
    for (const item of node) queriesIn(item, found);
    return found;
  }
  const n = as(node);
  if (!n) return found;
  if (n.kind === 'ValueNode' || n.kind === 'PrimitiveValueListNode') return found;
  if (QUERY_KINDS.has(n.kind)) found.push(n);
  for (const value of Object.values(n)) {
    if (value && typeof value === 'object') queriesIn(value, found);
  }
  return found;
}

export function checkTenantQuery(root: RootOperationNode, scope: TenantScope): void {
  if (!QUERY_KINDS.has(root.kind)) {
    throw new TenantGuardError(`${root.kind} statements are not allowed through the tenant guard.`);
  }
  const checker = new Checker(scope);
  for (const query of queriesIn(root)) checker.checkQuery(query);
}

export class TenantGuardPlugin implements KyselyPlugin {
  constructor(private readonly scope: TenantScope) {}

  transformQuery({ node }: PluginTransformQueryArgs): RootOperationNode {
    checkTenantQuery(node, this.scope);
    return node;
  }

  async transformResult({ result }: PluginTransformResultArgs): Promise<QueryResult<UnknownRow>> {
    return result;
  }
}
