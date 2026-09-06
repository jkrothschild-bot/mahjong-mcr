import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { AuthService } from './AuthService.js'
import { AuthProvider } from './AuthContext.js'
import { CurrentUserRoleProvider, useCurrentUserRole } from './CurrentUserRoleContext.js'
import type { AuthUser } from './authTypes.js'
import type { UserRoleService } from './UserRoleService.js'

const USER: AuthUser = { id: 'user-1', email: 'player@example.com' }

function authService(user: AuthUser | null): AuthService {
  return {
    configured: true,
    getCurrentUser: vi.fn(async () => user),
    signUp: vi.fn(), signIn: vi.fn(), signOut: vi.fn(), resetPassword: vi.fn(),
    updatePassword: vi.fn(), updateAccount: vi.fn(), subscribe: vi.fn(() => () => {}),
  }
}

function wrapper(user: AuthUser | null, getRole: UserRoleService['getRole']) {
  const roles: UserRoleService = { getRole }
  return ({ children }: { children: ReactNode }) => (
    <AuthProvider service={authService(user)}>
      <CurrentUserRoleProvider service={roles}>{children}</CurrentUserRoleProvider>
    </AuthProvider>
  )
}

describe('CurrentUserRoleProvider', () => {
  it('reports an administrator from the database-backed role service', async () => {
    const { result } = renderHook(() => useCurrentUserRole(), { wrapper: wrapper(USER, vi.fn(async () => 'admin' as const)) })
    await waitFor(() => expect(result.current.status).toBe('admin'))
    expect(result.current).toMatchObject({ role: 'admin', isAdmin: true })
  })

  it('reports an ordinary authenticated user without admin access', async () => {
    const { result } = renderHook(() => useCurrentUserRole(), { wrapper: wrapper(USER, vi.fn(async () => 'user' as const)) })
    await waitFor(() => expect(result.current.status).toBe('user'))
    expect(result.current.isAdmin).toBe(false)
  })

  it('does not query roles for a guest', async () => {
    const getRole = vi.fn(async () => 'admin' as const)
    const { result } = renderHook(() => useCurrentUserRole(), { wrapper: wrapper(null, getRole) })
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'))
    expect(result.current.isAdmin).toBe(false)
    expect(getRole).not.toHaveBeenCalled()
  })

  it('fails closed when the role lookup fails', async () => {
    const { result } = renderHook(() => useCurrentUserRole(), { wrapper: wrapper(USER, vi.fn(async () => { throw new Error('role lookup failed') })) })
    await waitFor(() => expect(result.current.status).toBe('user'))
    expect(result.current).toMatchObject({ role: 'user', isAdmin: false })
  })
})
