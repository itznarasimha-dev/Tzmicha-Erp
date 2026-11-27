import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Outlet, useLocation } from 'react-router-dom'
import { getModule } from '../../config/navigation'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { EmployeeProfileModal } from './EmployeeProfileModal'

const COLLAPSE_KEY = 'totally-erp-marketing-sidebar-collapsed'
export function AppLayout() {
  const location = useLocation()
  const reducedMotion = useReducedMotion()

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  const { module, activeTabLabel } = useMemo(() => {
    const segments = location.pathname.split('/').filter(Boolean)
    const mod = getModule(segments[1])
    const tab = mod?.tabs.find((item) => item.id === segments[2])
    return { module: mod, activeTabLabel: tab?.label }
  }, [location.pathname])

  // Keep the module shell mounted while switching horizontal tabs so the
  // sliding tab indicator can animate between destinations.
  const pageKey = module?.id ?? location.pathname

  useEffect(() => {
    setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, String(collapsed))
    } catch {
      /* ignore */
    }
  }, [collapsed])

  useEffect(() => {
    document.body.classList.toggle('nav-open', mobileOpen)
    return () => document.body.classList.remove('nav-open')
  }, [mobileOpen])

  return (
    <div
      className={[
        'app-shell',
        collapsed ? 'is-collapsed' : '',
        mobileOpen ? 'is-mobile-open' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenProfile={() => setProfileOpen(true)}
      />
      <div className="app-content">
        <Topbar
          module={module}
          activeTabLabel={activeTabLabel}
          onOpenMobileNav={() => setMobileOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
        />
        <main className="page" id="main-content">
          <motion.div
            key={pageKey}
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.2, 0.65, 0.35, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <EmployeeProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  )
}
