import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { createDurableMemory, listMemory, deleteMemory } from '@/lib/individual/vyraMemory'

describe('createDurableMemory — Phase 4 Part 9/14', () => {
  it('creates a new active durable memory row', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    const result = await createDurableMemory(supabase, {
      memberId: 'm1', memoryType: 'equipment_constraint', memoryKey: 'hack_squat_machine',
      memoryValue: "No hack squat machine at my gym", structuredValue: { equipment_tag: 'hack_squat_machine' },
    })
    expect(result.ok).toBe(true)
    expect(db.vyra_memory).toHaveLength(1)
    expect(db.vyra_memory![0]).toMatchObject({ member_id: 'm1', scope: 'durable', status: 'active', confirmed_by_user: true })
  })

  it('supersedes an existing active row for the same key rather than duplicating it', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    await createDurableMemory(supabase, { memberId: 'm1', memoryType: 'dietary_constraint', memoryKey: 'monday_non_veg', memoryValue: 'No non-veg on Mondays' })
    await createDurableMemory(supabase, { memberId: 'm1', memoryType: 'dietary_constraint', memoryKey: 'monday_non_veg', memoryValue: 'No non-veg or fish on Mondays' })

    const active = db.vyra_memory!.filter(r => r.status === 'active')
    const superseded = db.vyra_memory!.filter(r => r.status === 'superseded')
    expect(active).toHaveLength(1)
    expect(superseded).toHaveLength(1)
    expect(active[0].memory_value).toBe('No non-veg or fish on Mondays')
    expect(superseded[0].superseded_by).toBe(active[0].id)
  })

  it('never creates two contradictory active rows for the same (member, type, key)', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    await createDurableMemory(supabase, { memberId: 'm1', memoryType: 'equipment_constraint', memoryKey: 'hack_squat_machine', memoryValue: 'v1' })
    await createDurableMemory(supabase, { memberId: 'm1', memoryType: 'equipment_constraint', memoryKey: 'hack_squat_machine', memoryValue: 'v2' })
    await createDurableMemory(supabase, { memberId: 'm1', memoryType: 'equipment_constraint', memoryKey: 'hack_squat_machine', memoryValue: 'v3' })
    expect(db.vyra_memory!.filter(r => r.status === 'active')).toHaveLength(1)
  })

  it('keeps different members\' memory fully isolated', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    await createDurableMemory(supabase, { memberId: 'm1', memoryType: 'equipment_constraint', memoryKey: 'hack_squat_machine', memoryValue: 'm1 value' })
    await createDurableMemory(supabase, { memberId: 'm2', memoryType: 'equipment_constraint', memoryKey: 'hack_squat_machine', memoryValue: 'm2 value' })
    const m1Memory = await listMemory(supabase, 'm1')
    const m2Memory = await listMemory(supabase, 'm2')
    expect(m1Memory).toHaveLength(1)
    expect(m2Memory).toHaveLength(1)
    expect(m1Memory[0].memory_value).toBe('m1 value')
    expect(m2Memory[0].memory_value).toBe('m2 value')
  })
})

describe('listMemory / deleteMemory — Phase 4 Part 14, reviewable and deletable', () => {
  it('lists only active memory', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    await createDurableMemory(supabase, { memberId: 'm1', memoryType: 'equipment_constraint', memoryKey: 'a', memoryValue: 'v1' })
    await createDurableMemory(supabase, { memberId: 'm1', memoryType: 'equipment_constraint', memoryKey: 'a', memoryValue: 'v2' }) // supersedes v1
    const memory = await listMemory(supabase, 'm1')
    expect(memory).toHaveLength(1)
    expect(memory[0].memory_value).toBe('v2')
  })

  it('deleting retires the row rather than hard-deleting it', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    await createDurableMemory(supabase, { memberId: 'm1', memoryType: 'equipment_constraint', memoryKey: 'a', memoryValue: 'v1' })
    const id = db.vyra_memory![0].id as string
    const result = await deleteMemory(supabase, 'm1', id)
    expect(result.ok).toBe(true)
    expect(db.vyra_memory![0].status).toBe('retired')
    expect(await listMemory(supabase, 'm1')).toHaveLength(0)
  })

  it('a member cannot delete another member\'s memory', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    await createDurableMemory(supabase, { memberId: 'm1', memoryType: 'equipment_constraint', memoryKey: 'a', memoryValue: 'v1' })
    const id = db.vyra_memory![0].id as string
    await deleteMemory(supabase, 'm2-attacker', id)
    // The fake's update().eq('id',x).eq('member_id','m2-attacker') matches no row, so nothing changes.
    expect(db.vyra_memory![0].status).toBe('active')
  })
})
