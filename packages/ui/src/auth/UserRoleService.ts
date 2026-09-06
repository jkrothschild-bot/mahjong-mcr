import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseClient } from './supabaseClient.js'

export type AppRole = 'user' | 'admin'

export interface UserRoleService {
  getRole(userId: string): Promise<AppRole>
}

export class SupabaseUserRoleService implements UserRoleService {
  private readonly client: SupabaseClient

  constructor(client: SupabaseClient) { this.client = client }

  async getRole(userId: string): Promise<AppRole> {
    const { data, error } = await this.client
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle()
    if (error) throw error
    return data?.role === 'admin' ? 'admin' : 'user'
  }
}

class UnavailableUserRoleService implements UserRoleService {
  async getRole(): Promise<AppRole> { return 'user' }
}

export function createUserRoleService(): UserRoleService {
  const client = getSupabaseClient()
  return client ? new SupabaseUserRoleService(client) : new UnavailableUserRoleService()
}
