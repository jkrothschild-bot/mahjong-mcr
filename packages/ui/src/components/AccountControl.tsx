import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AuthUser } from '../auth/authTypes.js'
import { useCurrentUserRole } from '../auth/CurrentUserRoleContext.js'
import { AccountIcon } from './AccountIcon.js'
import { Tooltip } from './Tooltip.js'

export interface AccountControlProps {
  user: AuthUser
  onSignOut: () => void | Promise<void>
  tone?: 'light' | 'dark'
}

export function accountDisplayName(user: AuthUser): string {
  const displayName = user.displayName?.trim()
  if (displayName) return displayName
  const email = user.email.trim()
  return email || 'Account'
}

export function AccountControl({ user, onSignOut, tone = 'light' }: AccountControlProps) {
  const [open, setOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const accountLinkRef = useRef<HTMLAnchorElement>(null)
  const name = accountDisplayName(user)
  const { isAdmin } = useCurrentUserRole()

  useEffect(() => {
    if (!open) return
    accountLinkRef.current?.focus()
    const closeFromOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    const closeFromEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', closeFromOutside)
    document.addEventListener('keydown', closeFromEscape)
    return () => {
      document.removeEventListener('pointerdown', closeFromOutside)
      document.removeEventListener('keydown', closeFromEscape)
    }
  }, [open])

  const signOut = async () => {
    setSigningOut(true)
    try { await onSignOut() } finally { setSigningOut(false); setOpen(false) }
  }

  const dark = tone === 'dark'
  return <div ref={rootRef} className="relative shrink-0">
    <Tooltip content={name} hidden={open}><button
      ref={triggerRef}
      type="button"
      aria-label="Account"
      aria-haspopup="menu"
      aria-expanded={open}
      onClick={() => setOpen((current) => !current)}
      className={`inline-grid size-11 place-items-center rounded-lg border transition-colors ${dark ? 'border-neutral-600 text-neutral-200 hover:bg-neutral-800 focus-visible:outline-neutral-200' : 'border-emerald-900/20 text-emerald-950 hover:bg-emerald-50 focus-visible:outline-emerald-700'} focus-visible:outline-2 focus-visible:outline-offset-2`}
    ><AccountIcon /></button></Tooltip>
    {open && <div role="menu" aria-label="Account menu" className={`absolute right-0 z-[110] mt-2 w-64 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border p-2 shadow-2xl ${dark ? 'border-neutral-600 bg-neutral-900 text-neutral-100' : 'border-stone-200 bg-white text-stone-900'}`}>
      <div className={`min-w-0 border-b px-2 pb-2 ${dark ? 'border-neutral-700' : 'border-stone-200'}`}>
        <p className="break-words font-semibold leading-5">{name}</p>
        <p className={`mt-0.5 break-all text-xs ${dark ? 'text-neutral-400' : 'text-stone-500'}`}>{user.email}</p>
      </div>
      <Link ref={accountLinkRef} role="menuitem" to="/account" onClick={() => setOpen(false)} className={`mt-1 flex min-h-11 items-center rounded-lg px-3 text-sm font-medium ${dark ? 'hover:bg-neutral-800' : 'hover:bg-stone-100'}`}>Account</Link>
      {isAdmin && <Link role="menuitem" to="/admin/players" onClick={() => setOpen(false)} className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-medium ${dark ? 'hover:bg-neutral-800' : 'hover:bg-stone-100'}`}>Player report</Link>}
      <button type="button" role="menuitem" disabled={signingOut} onClick={() => void signOut()} className={`flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium disabled:opacity-60 ${dark ? 'hover:bg-neutral-800' : 'hover:bg-stone-100'}`}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
    </div>}
  </div>
}
