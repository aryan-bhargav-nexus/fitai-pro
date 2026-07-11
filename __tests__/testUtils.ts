// A minimal, purpose-built fake Supabase query builder — not a general mock
// library. It supports exactly the chain shapes lib/services/events.ts and
// lib/services/memberState.ts actually use: from().select/insert/update/
// upsert().eq()*.order()?.limit()?.single()/maybeSingle(). It also models
// unique-constraint conflicts (23505) so idempotency behaviour can be tested
// without a real Postgres instance. This is a stand-in for genuine
// integration testing, not a replacement for it — see the Phase 1 report's
// "known limitations" for what still needs a real database to verify.

export interface FakeDB {
  [table: string]: Record<string, unknown>[]
}

export interface FakeSupabaseOptions {
  /** table -> column that must be unique (insert conflicts if a row with the same non-null value exists) */
  uniqueKeys?: Record<string, string>
  /** Force a specific operation on a specific table to fail once. */
  failOn?: { table: string; op: 'insert' | 'update' | 'upsert'; error: { code?: string; message: string } }
}

let autoId = 1

export function makeFakeSupabase(db: FakeDB, opts: FakeSupabaseOptions = {}) {
  return {
    from(table: string) {
      const rows = db[table] || (db[table] = [])
      let mode: 'select' | 'insert' | 'update' | 'upsert' = 'select'
      let payload: Record<string, unknown> | null = null
      const filters: [string, unknown][] = []
      const notFilters: [string, unknown][] = []
      let orderCol: string | null = null
      let orderAsc = true
      let limitN: number | null = null

      const matches = (row: Record<string, unknown>) =>
        filters.every(([c, v]) => row[c] === v) && notFilters.every(([c, v]) => row[c] !== v)

      const resolve = (strict: boolean) => {
        if (mode === 'insert' || mode === 'upsert') {
          if (opts.failOn && opts.failOn.table === table && opts.failOn.op === mode) {
            return { data: null, error: opts.failOn.error }
          }
          const uniqueKey = opts.uniqueKeys?.[table]
          const value = payload![uniqueKey ?? '']
          if (uniqueKey && value != null) {
            const existing = rows.find(r => r[uniqueKey] === value)
            if (existing) {
              if (mode === 'upsert') {
                Object.assign(existing, payload)
                return { data: { ...existing }, error: null } // snapshot, not a live reference
              }
              return { data: null, error: { code: '23505', message: `duplicate key value violates unique constraint on ${table}.${uniqueKey}` } }
            }
          }
          const newRow = { id: `${table}-${autoId++}`, created_at: new Date().toISOString(), ...payload }
          rows.push(newRow)
          return { data: { ...newRow }, error: null } // snapshot — later mutations to `rows` must not retroactively change what a caller already received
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
        let result = rows.filter(matches)
        if (orderCol) {
          const col = orderCol
          result = [...result].sort((a, b) => {
            const av = String(a[col] ?? ''); const bv = String(b[col] ?? '')
            return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av)
          })
        }
        if (limitN != null) result = result.slice(0, limitN)
        if (strict) {
          if (result.length === 0) return { data: null, error: { message: 'no rows found', code: 'PGRST116' } }
          return { data: { ...result[0] }, error: null }
        }
        return { data: result[0] ? { ...result[0] } : null, error: null }
      }

      const builder = {
        select() { return builder },
        insert(values: Record<string, unknown>) { mode = 'insert'; payload = values; return builder },
        update(values: Record<string, unknown>) { mode = 'update'; payload = values; return builder },
        upsert(values: Record<string, unknown>) { mode = 'upsert'; payload = values; return builder },
        eq(col: string, val: unknown) { filters.push([col, val]); return builder },
        // Only the `.not(col, 'is', null)` shape used by this codebase is modeled.
        not(col: string, _operator: string, val: unknown) { notFilters.push([col, val]); return builder },
        order(col: string, o?: { ascending?: boolean }) { orderCol = col; orderAsc = o?.ascending !== false; return builder },
        limit(n: number) { limitN = n; return builder },
        maybeSingle: async () => resolve(false),
        single: async () => resolve(true),
      }
      return builder
    },
  }
}
