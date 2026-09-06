import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { SupabaseUserRoleService } from './UserRoleService.js'

function clientReturning(result: { data: { role?: string } | null; error: Error | null }): SupabaseClient {
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => result,
  }
  return { from: () => query } as unknown as SupabaseClient
}

describe('SupabaseUserRoleService', () => {
  it('accepts only the explicit admin database role as administrator', async () => {
    await expect(new SupabaseUserRoleService(clientReturning({ data: { role: 'admin' }, error: null })).getRole('user-1')).resolves.toBe('admin')
  })

  it.each([
    ['a missing row', null],
    ['the normal role', { role: 'user' }],
    ['an unexpected value', { role: 'owner' }],
  ])('fails closed for %s', async (_label, data) => {
    await expect(new SupabaseUserRoleService(clientReturning({ data, error: null })).getRole('user-1')).resolves.toBe('user')
  })

  it('surfaces lookup errors for the role provider to fail closed', async () => {
    await expect(new SupabaseUserRoleService(clientReturning({ data: null, error: new Error('denied') })).getRole('user-1')).rejects.toThrow('denied')
  })
})
