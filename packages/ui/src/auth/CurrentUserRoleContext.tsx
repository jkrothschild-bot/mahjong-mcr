/* oxlint-disable react/only-export-components -- Provider and hook intentionally share this module. */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from './AuthContext.js'
import { createUserRoleService, type AppRole, type UserRoleService } from './UserRoleService.js'

export type CurrentUserRoleStatus = 'loading' | 'unauthenticated' | AppRole

export interface CurrentUserRoleValue {
  status: CurrentUserRoleStatus
  role: AppRole
  isAdmin: boolean
}

const DEFAULT_VALUE: CurrentUserRoleValue = { status: 'unauthenticated', role: 'user', isAdmin: false }
const CurrentUserRoleContext = createContext<CurrentUserRoleValue>(DEFAULT_VALUE)
const defaultService = createUserRoleService()

export function CurrentUserRoleProvider({ children, service = defaultService }: { children: ReactNode; service?: UserRoleService }) {
  const auth = useAuth()
  const [resolved, setResolved] = useState<{ userId: string; role: AppRole } | null>(null)

  useEffect(() => {
    let active = true
    if (auth.loading || !auth.user) return () => { active = false }

    const userId = auth.user.id
    void service.getRole(userId)
      .then((role) => { if (active) setResolved({ userId, role: role === 'admin' ? 'admin' : 'user' }) })
      .catch(() => { if (active) setResolved({ userId, role: 'user' }) })
    return () => { active = false }
  }, [auth.loading, auth.user, service])

  const status: CurrentUserRoleStatus = auth.loading
    ? 'loading'
    : !auth.user
      ? 'unauthenticated'
      : resolved?.userId === auth.user.id
        ? resolved.role
        : 'loading'
  const value = useMemo<CurrentUserRoleValue>(() => ({
    status,
    role: status === 'admin' ? 'admin' : 'user',
    isAdmin: status === 'admin',
  }), [status])

  return <CurrentUserRoleContext.Provider value={value}>{children}</CurrentUserRoleContext.Provider>
}

export function useCurrentUserRole(): CurrentUserRoleValue {
  return useContext(CurrentUserRoleContext)
}
