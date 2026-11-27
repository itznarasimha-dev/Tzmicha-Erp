import React, { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { AlertTriangle, RefreshCw, X } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { GlobalSearchModal } from './GlobalSearchModal';
import { RouteErrorBoundary } from '../common/RouteErrorBoundary';
import { useErpStore } from '../../store/useErpStore';

export const AppLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const apiError = useErpStore((s) => s.apiError);
  const clearApiError = useErpStore((s) => s.clearApiError);
  const fetchLiveDataFromApi = useErpStore((s) => s.fetchLiveDataFromApi);

  useEffect(() => {
    useErpStore.getState().fetchLiveDataFromApi();
  }, []);

  return (
    <div className="h-screen w-screen overflow-x-hidden overflow-y-auto flex bg-[var(--bg)] text-[var(--text)] relative selection:bg-indigo-600 selection:text-white font-sans">
      {/* Subtle ambient lighting wash */}
      <div className="mesh-gradient-bg pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="mesh-orb-1" />
        <div className="mesh-orb-2" />
        <div className="grid-overlay" />
      </div>

      {/* Left Sidebar (Fixed Viewport Height, Self-contained Nav Scroll) */}
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Main Content Viewport Column */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative z-10">
        {/* Fixed Header */}
        <Header
          onToggleMobile={() => setMobileOpen(true)}
          onToggleCollapse={() => setCollapsed(!collapsed)}
          collapsed={collapsed}
          onOpenSearch={() => setSearchOpen(true)}
        />

        {/* Scrollable Main Viewport with Strict X-Axis Containment and Smooth Y-Axis Scrolling */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-3 sm:p-6 lg:p-8 w-full max-w-[1600px] mx-auto space-y-4 sm:space-y-6 pb-20">
          {apiError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-[var(--warning-soft)] px-4 py-3 text-xs text-amber-900 shadow-xs backdrop-blur-md dark:border-amber-500/30 dark:text-amber-100"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="font-medium truncate">{apiError}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void fetchLiveDataFromApi()}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-[var(--surface)] px-2.5 py-1 font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:text-amber-100"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </button>
                <button
                  type="button"
                  onClick={clearApiError}
                  aria-label="Dismiss error banner"
                  className="rounded-lg p-1 text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
          <RouteErrorBoundary>
            <Outlet />
          </RouteErrorBoundary>
        </main>
      </div>

      {/* Global Quick Search Modal */}
      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
};
