// A minimal, purpose-built fake Supabase query builder — not a general mock
// library. It supports exactly the chain shapes this codebase's services
// actually use: from().select/insert/update/upsert/delete().eq()*.lt()*.
// in()*.not()*.order()?.limit()?.single()/maybeSingle()/(awaited directly).
// It also models unique-constraint conflicts (23505) so idempotency
// behaviour can be tested without a real Postgres instance. This is a
// stand-in for genuine integration testing, not a replacement for it — see
// the Phase 1 report's "known limitations" for what still needs a real
// database to verify.

export interface FakeDB {
  [table: string]: Record<string, unknown>[]
}

/**
 * A string/array is a plain (always-enforced) unique key. An object form
 * models a Postgres *partial* unique index — the conflict only applies
 * between rows that also match `where` (e.g. `member_signals`'s real index
 * is unique on (member_id, signal_type) only WHERE status = 'active', so a
 * resolved row must not block a later active one). A `where` value may be a
 * scalar (equality) or an array (membership — e.g. `status in
 * ('active','weakened')`, matching member_memories' real partial index).
 */
export type UniqueKeySpec = string | string[] | { columns: string | string[]; where: Record<string, unknown> }

export interface FakeSupabaseOptions {
  /** table -> column(s) that must be unique together (insert/upsert conflicts if a row with the same non-null value(s) exists). */
  uniqueKeys?: Record<string, UniqueKeySpec>
  /** Force a specific operation on a specific table to fail once. */
  failOn?: { table: string; op: 'insert' | 'update' | 'upsert' | 'delete'; error: { code?: string; message: string } }
}

let autoId = 1

// Real Postgres generates genuine UUIDs for `id` columns, and several event
// payload schemas validate foreign ids with z.string().uuid() (e.g.
// signal_id, plan_id). Generated ids must be UUID-shaped so rows created via
// this fake client can legally flow into emitMemberEvent(), matching what a
// real database would produce.
function nextFakeId(): string {
  const hex = (autoId++).toString(16).padStart(12, '0')
  return `00000000-0000-4000-8000-${hex}`
}

function findByUniqueKey(
  rows: Record<string, unknown>[],
  uniqueKeys: Record<string, UniqueKeySpec> | undefined,
  table: string,
  candidate: Record<string, unknown>,
): Record<string, unknown> | undefined {
  const key = uniqueKeys?.[table]
  if (!key) return undefined
  const isPartial = typeof key === 'object' && !Array.isArray(key)
  const cols = isPartial ? (Array.isArray(key.columns) ? key.columns : [key.columns]) : Array.isArray(key) ? key : [key]
  const where = isPartial ? key.where : undefined
  if (cols.some(c => candidate[c] == null)) return undefined
  // The candidate itself must satisfy the partial condition, or it can never
  // conflict (e.g. inserting a non-active row never trips an active-only index).
  const matchesWhereClause = (row: Record<string, unknown>) =>
    !where || Object.entries(where).every(([c, v]) => (Array.isArray(v) ? v.includes(row[c]) : row[c] === v))
  if (!matchesWhereClause(candidate)) return undefined
  return rows.find(r => cols.every(c => r[c] === candidate[c]) && matchesWhereClause(r))
}

export function makeFakeSupabase(db: FakeDB, opts: FakeSupabaseOptions = {}) {
  return {
    from(table: string) {
      const rows = db[table] || (db[table] = [])
      let mode: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select'
      let payload: Record<string, unknown> | Record<string, unknown>[] | null = null
      const filters: [string, unknown][] = []
      const notFilters: [string, unknown][] = []
      const ltFilters: [string, unknown][] = []
      const gteFilters: [string, unknown][] = []
      const inFilters: [string, unknown[]][] = []
      let orderCol: string | null = null
      let orderAsc = true
      let limitN: number | null = null
      let wantCount = false

      const matches = (row: Record<string, unknown>) =>
        filters.every(([c, v]) => row[c] === v) &&
        notFilters.every(([c, v]) => row[c] !== v) &&
        ltFilters.every(([c, v]) => String(row[c] ?? '') < String(v)) &&
        gteFilters.every(([c, v]) => String(row[c] ?? '') >= String(v)) &&
        inFilters.every(([c, values]) => values.includes(row[c]))

      const applyOrderLimit = (result: Record<string, unknown>[]) => {
        if (orderCol) {
          const col = orderCol
          result = [...result].sort((a, b) => {
            const av = String(a[col] ?? ''); const bv = String(b[col] ?? '')
            return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av)
          })
        }
        if (limitN != null) result = result.slice(0, limitN)
        return result
      }

      const resolveSingle = (strict: boolean) => {
        if (mode === 'insert' || mode === 'upsert') {
          if (opts.failOn && opts.failOn.table === table && opts.failOn.op === mode) {
            return { data: null, error: opts.failOn.error }
          }
          const values = (Array.isArray(payload) ? payload[0] : payload) as Record<string, unknown>
          const existing = findByUniqueKey(rows, opts.uniqueKeys, table, values)
          if (existing) {
            if (mode === 'upsert') {
              Object.assign(existing, values)
              return { data: { ...existing }, error: null }
            }
            return { data: null, error: { code: '23505', message: `duplicate key value violates unique constraint on ${table}` } }
          }
          const newRow = { id: nextFakeId(), created_at: new Date().toISOString(), ...values }
          rows.push(newRow)
          return { data: { ...newRow }, error: null }
        }
        if (mode === 'update') {
          if (opts.failOn && opts.failOn.table === table && opts.failOn.op === 'update') {
            return { data: null, error: opts.failOn.error }
          }
          const idx = rows.findIndex(matches)
          if (idx === -1) return { data: null, error: { message: 'no matching row' } }
          Object.assign(rows[idx], payload)
          return { data: { ...rows[idx] }, error: null }
        }
        // select
        const result = applyOrderLimit(rows.filter(matches))
        if (strict) {
          if (result.length === 0) return { data: null, error: { message: 'no rows found', code: 'PGRST116' } }
          return { data: { ...result[0] }, error: null }
        }
        return { data: result[0] ? { ...result[0] } : null, error: null }
      }

      // Generic (non-single) resolution — used when the caller awaits the
      // builder directly, e.g. `await supabase.from(x).select('id').lt(...)`.
      const resolveMany = () => {
        if (mode === 'insert' || mode === 'upsert') {
          if (opts.failOn && opts.failOn.table === table && opts.failOn.op === mode) {
            return { data: null, error: opts.failOn.error }
          }
          const values = Array.isArray(payload) ? payload : [payload as Record<string, unknown>]
          const results: Record<string, unknown>[] = []
          for (const v of values) {
            const existing = findByUniqueKey(rows, opts.uniqueKeys, table, v)
            if (existing) {
              if (mode === 'upsert') { Object.assign(existing, v); results.push({ ...existing }) }
              // insert-mode conflict on a composite/simple unique key: silently
              // skip this row (models `ignoreDuplicates: true`, the only mode
              // this codebase's upsert-array call sites actually use).
              continue
            }
            const newRow = { id: nextFakeId(), created_at: new Date().toISOString(), ...v }
            rows.push(newRow)
            results.push({ ...newRow })
          }
          return { data: results, error: null }
        }
        if (mode === 'delete') {
          if (opts.failOn && opts.failOn.table === table && opts.failOn.op === 'delete') {
            return { data: null, error: opts.failOn.error }
          }
          const toDelete = rows.filter(matches)
          for (const row of toDelete) {
            const idx = rows.indexOf(row)
            if (idx !== -1) rows.splice(idx, 1)
          }
          return { data: toDelete, error: null }
        }
        if (mode === 'update') {
          if (opts.failOn && opts.failOn.table === table && opts.failOn.op === 'update') {
            return { data: null, error: opts.failOn.error }
          }
          const matched = rows.filter(matches)
          for (const row of matched) Object.assign(row, payload)
          return { data: matched.map(r => ({ ...r })), error: null }
        }
        // select
        const selected = applyOrderLimit(rows.filter(matches)).map(r => ({ ...r }))
        return { data: selected, error: null, ...(wantCount ? { count: selected.length } : {}) }
      }

      const builder = {
        // Models `.select('*', { count: 'exact', head: true })` — the shape
        // this codebase's entitlement-checking code actually uses to count
        // rows without fetching them.
        select(_cols?: string, opts?: { count?: string }) { if (opts?.count) wantCount = true; return builder },
        insert(values: Record<string, unknown> | Record<string, unknown>[]) { mode = 'insert'; payload = values; return builder },
        update(values: Record<string, unknown>) { mode = 'update'; payload = values; return builder },
        upsert(values: Record<string, unknown> | Record<string, unknown>[]) { mode = 'upsert'; payload = values; return builder },
        delete() { mode = 'delete'; return builder },
        eq(col: string, val: unknown) { filters.push([col, val]); return builder },
        // `.is(col, null)` — the real PostgREST-correct way to match NULL
        // (unlike `.eq()`, which real supabase-js does NOT special-case for
        // null). Modeled as a plain equality filter here since this fake's
        // `matches()` already does a JS `===` comparison, which correctly
        // treats `null === null` as true — same outcome PostgREST's
        // `is.null` produces, for this fake's purposes.
        is(col: string, val: unknown) { filters.push([col, val]); return builder },
        // Only the `.not(col, 'is', null)` shape used by this codebase is modeled.
        not(col: string, _operator: string, val: unknown) { notFilters.push([col, val]); return builder },
        lt(col: string, val: unknown) { ltFilters.push([col, val]); return builder },
        gte(col: string, val: unknown) { gteFilters.push([col, val]); return builder },
        in(col: string, values: unknown[]) { inFilters.push([col, values]); return builder },
        order(col: string, o?: { ascending?: boolean }) { orderCol = col; orderAsc = o?.ascending !== false; return builder },
        limit(n: number) { limitN = n; return builder },
        maybeSingle: async () => resolveSingle(false),
        single: async () => resolveSingle(true),
        // Makes `await supabase.from(x)...` work without an explicit
        // single()/maybeSingle() call, matching real supabase-js.
        then(onFulfilled: (v: { data: unknown; error: unknown }) => unknown, onRejected?: (e: unknown) => unknown) {
          return Promise.resolve(resolveMany()).then(onFulfilled, onRejected)
        },
      }
      return builder
    },
  }
}
