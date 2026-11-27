import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { Activity, Database } from './types'
import { createEmptyHrDatabase } from './data/defaults'
import { uid } from './lib/utils'
import { fetchHrDatabase } from './api-sync'
import {
  ApiError,
  hasApiToken,
  isApiConfigured,
  setAccessToken,
  setUnauthorizedHandler,
} from '@/lib/api/client'
import { fetchCurrentUser, type ApiMe } from '@/lib/api/auth'
import { HR_UPDATED_EVENT } from '@/lib/appEvents'

const STORAGE_KEY = 'titan-hr-db-v1'
const THEME_KEY = 'titan-hr-theme'

/**
 * One-off, non-destructive correction for the two legacy Marketing demo
 * employees. Only the known-invalid legacy designation is rewritten; IDs,
 * reporting lines, payroll, leave and every other record are left untouched.
 * Once corrected the rule no longer matches, so later manual edits are kept.
 */
const LEGACY_DESIGNATION_FIXES: Record<string, { from: string; to: string }> = {
  'EMP-012': { from: 'Marketing Lead', to: 'Manager' },
  'EMP-013': { from: 'Content Strategist', to: 'Junior' },
}

function reconcileEmployeeStructure(db: Database): Database {
  let changed = false
  const employees = db.employees.map((employee) => {
    const fix = LEGACY_DESIGNATION_FIXES[employee.id]
    if (!fix || employee.department !== 'Marketing' || employee.designation !== fix.from) return employee
    changed = true
    return { ...employee, designation: fix.to }
  })
  return changed ? { ...db, employees } : db
}

function loadDb(): Database {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Database
      if (parsed && Array.isArray(parsed.employees) && parsed.settings) {
        return reconcileEmployeeStructure(parsed)
      }
    }
  } catch {
    // corrupted store — fall back to clean database defaults
  }
  return createEmptyHrDatabase()
}

export type ToastType = 'success' | 'error' | 'info' | 'warning'
export interface Toast {
  id: string
  message: string
  description?: string
  type: ToastType
}

export type HrDataSource = 'demo' | 'api'
export type HrSyncStatus = 'idle' | 'loading' | 'ready' | 'error'
/** Lifecycle of the verified caller identity fetched from `GET /me`. */
export type HrIdentityStatus = 'idle' | 'loading' | 'ready' | 'error' | 'anonymous'

interface StoreContextValue {
  db: Database
  setDb: React.Dispatch<React.SetStateAction<Database>>
  update: (updater: (db: Database) => Database) => void
  resetDemo: () => void
  logActivity: (type: Activity['type'], title: string, detail: string, actor?: string) => void
  toast: (message: string, type?: ToastType, description?: string) => void
  toasts: Toast[]
  dismissToast: (id: string) => void
  /** Which backing store is currently shown: the real API or localStorage demo data. */
  dataSource: HrDataSource
  syncStatus: HrSyncStatus
  syncError: string | null
  /** Verified caller identity (API mode) for frontend permission-aware UI. Backend remains authoritative. */
  identity: ApiMe | null
  /** Lifecycle of the identity lookup (`idle` in demo mode). */
  identityStatus: HrIdentityStatus
  /** Reason the identity lookup failed (expired session, network, ...). */
  identityError: string | null
  /**
   * Collections the API refused for the signed-in role. The portal stays in
   * API mode and surfaces these instead of showing demo records.
   */
  collectionErrors: Record<string, string>
  /** Re-read the verified identity from `GET /me`. */
  refreshIdentity: () => Promise<void>
  /** Re-fetch every HR collection and identity from the API. */
  refreshFromApi: () => Promise<void>
}

const StoreContext = createContext<StoreContextValue | null>(null)

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<Database>(() => createEmptyHrDatabase())
  const [toasts, setToasts] = useState<Toast[]>([])
  const [dataSource, setDataSource] = useState<HrDataSource>('api')
  const [syncStatus, setSyncStatus] = useState<HrSyncStatus>('idle')
  const [syncError, setSyncError] = useState<string | null>(null)
  const [identity, setIdentity] = useState<ApiMe | null>(null)
  const [identityStatus, setIdentityStatus] = useState<HrIdentityStatus>('idle')
  const [identityError, setIdentityError] = useState<string | null>(null)
  const [collectionErrors, setCollectionErrors] = useState<Record<string, string>>({})
  const hydrationStarted = useRef(false)

  // Demo data is persisted locally. API-backed records live in the database and
  // must never be copied back into the demo localStorage bucket.
  useEffect(() => {
    if (dataSource !== 'demo') return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
      // Let other modules (Marketing employee selectors) re-read HR people.
      window.dispatchEvent(new CustomEvent(HR_UPDATED_EVENT))
    } catch {
      // storage may be full; the app remains fully functional in memory
    }
  }, [db, dataSource])

  const hydrateFromApi = useCallback(async () => {
    if (!isApiConfigured() || !hasApiToken()) {
      setIdentity(null)
      setIdentityStatus('anonymous')
      setIdentityError(null)
      setDataSource('api')
      setDb(createEmptyHrDatabase())
      setSyncStatus('idle')
      setSyncError('Sign in to load live HR data.')
      return
    }
    setSyncStatus('loading')
    setSyncError(null)
    setIdentityStatus('loading')
    setIdentityError(null)
    try {
      const { database, errors } = await fetchHrDatabase()
      setDb(database)
      setCollectionErrors(errors)
      setDataSource('api')
      setSyncStatus('ready')
    } catch (error) {
      setIdentity(null)
      setIdentityStatus('error')
      setDataSource('api')
      setDb(createEmptyHrDatabase())
      setSyncStatus('error')
      setSyncError(
        error instanceof ApiError && error.code === 'network_error'
          ? 'The ERP API is unreachable. Live HR data could not be loaded.'
          : error instanceof Error
            ? error.message
            : 'Could not load HR data from the API.',
      )
      return
    }
    // Identity is resolved after the data hydration so the first paint is not
    // blocked by an extra round-trip; a failure here never blanks the data.
    try {
      const me = await fetchCurrentUser()
      setIdentity(me)
      setIdentityStatus('ready')
      setIdentityError(null)
    } catch (error) {
      setIdentity(null)
      setIdentityStatus('error')
      setIdentityError(
        error instanceof ApiError && error.status === 401
          ? 'Your session has expired. Sign in again to access HR data.'
          : error instanceof Error
            ? error.message
            : 'Could not verify your ERP identity.',
      )
    }
  }, [])

  const refreshIdentity = useCallback(async () => {
    if (!isApiConfigured() || !hasApiToken()) {
      setIdentity(null)
      setIdentityStatus('anonymous')
      setIdentityError(null)
      return
    }
    setIdentityStatus('loading')
    setIdentityError(null)
    try {
      const me = await fetchCurrentUser()
      setIdentity(me)
      setIdentityStatus('ready')
    } catch (error) {
      setIdentity(null)
      setIdentityStatus('error')
      setIdentityError(
        error instanceof ApiError && error.status === 401
          ? 'Your session has expired. Sign in again to access HR data.'
          : error instanceof Error
            ? error.message
            : 'Could not verify your ERP identity.',
      )
    }
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      // A rejected token must not leave the portal showing authenticated data.
      setAccessToken(null)
      setIdentity(null)
      setIdentityStatus('anonymous')
      setIdentityError(null)
      setDataSource('api')
      setSyncStatus('idle')
    })
    if (hydrationStarted.current) return
    hydrationStarted.current = true
    void hydrateFromApi()
    return () => setUnauthorizedHandler(null)
  }, [hydrateFromApi])

  const update = useCallback((updater: (d: Database) => Database) => {
    setDb((prev) => updater(prev))
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (message: string, type: ToastType = 'success', description?: string) => {
      const id = uid('toast')
      setToasts((prev) => [...prev, { id, message, type, description }])
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, 4200)
    },
    [],
  )

  const logActivity = useCallback(
    (type: Activity['type'], title: string, detail: string, actor = 'Aisha Bello') => {
      setDb((prev) => ({
        ...prev,
        activities: [
          { id: uid('act'), type, title, detail, actor, date: new Date().toISOString() },
          ...prev.activities,
        ].slice(0, 40),
      }))
    },
    [],
  )

  const resetDemo = useCallback(() => {
    const fresh = createEmptyHrDatabase()
    setDb(fresh)
    setIdentity(null)
    setIdentityStatus('anonymous')
    setIdentityError(null)
    setCollectionErrors({})
    setDataSource('demo')
    setSyncStatus('idle')
    setSyncError(null)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh))
      window.dispatchEvent(new CustomEvent(HR_UPDATED_EVENT))
    } catch {
      // ignore
    }
    toast('Workspace reset', 'success', 'HR workspace cleared to empty defaults.')
  }, [toast])

  const refreshFromApi = useCallback(async () => {
    await hydrateFromApi()
    setSyncStatus((status) => {
      if (status === 'ready') toast('HR data refreshed', 'success', 'All modules and identity were reloaded from the API.')
      return status
    })
  }, [hydrateFromApi, toast])

  const value = useMemo(
    () => ({
      db,
      setDb,
      update,
      resetDemo,
      logActivity,
      toast,
      toasts,
      dismissToast,
      dataSource,
      syncStatus,
      syncError,
      identity,
      identityStatus,
      identityError,
      collectionErrors,
      refreshIdentity,
      refreshFromApi,
    }),
    [
      db,
      update,
      resetDemo,
      logActivity,
      toast,
      toasts,
      dismissToast,
      dataSource,
      syncStatus,
      syncError,
      identity,
      identityStatus,
      identityError,
      collectionErrors,
      refreshIdentity,
      refreshFromApi,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}

// ——— Theme ————————————————————————————————————————————————————————
interface ThemeContextValue {
  theme: 'light' | 'dark'
  toggleTheme: () => void
  setTheme: (t: 'light' | 'dark') => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'dark' || stored === 'light') return stored
    return 'light'
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  const setTheme = useCallback((t: 'light' | 'dark') => setThemeState(t), [])
  const toggleTheme = useCallback(() => setThemeState((t) => (t === 'light' ? 'dark' : 'light')), [])

  return <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider')
  return ctx
}
