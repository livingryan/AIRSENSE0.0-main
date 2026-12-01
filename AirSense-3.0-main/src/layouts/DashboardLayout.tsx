import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  Menu,
  Search,
  LogOut,
  ChevronDown,
  Sun,
  Moon,
  X,
  ArrowUpRight,
  LayoutDashboard,
  Map as MapIcon,
  Gauge,
  Bell,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { navGroups } from '@/config/navigation';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { kbdLabel } from '@/lib/platform';
import { NotificationCenter } from '@/components/layout/NotificationCenter';
import { AirSenseLogo, AirSenseSidebarMark } from '@/components/brand/AirSenseMark';

export function DashboardLayout() {
  const { user, profile, signOut } = useAuth();
  const { isDark, setTheme } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Global ⌘K / Ctrl+K opens the command palette
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Close profile menu on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-profile-menu]')) setShowProfile(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="dashboard-shell min-h-screen bg-[var(--color-bg)] flex relative overflow-x-clip selection:bg-[var(--color-primary-soft)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[260px] lg:w-[240px] bg-[var(--color-sidebar)] border-r border-[var(--color-border)] transform transition-transform duration-300 ease-out lg:translate-x-0 shadow-lg lg:shadow-none flex flex-col ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 flex items-center justify-between px-5 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2">
            <AirSenseLogo size="sm" region={false} mark={AirSenseSidebarMark} />
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-[var(--color-surface-2)] transition-colors"
            aria-label="Close menu"
          >
            <X className="w-4 h-4 text-muted" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 px-3 py-5 space-y-6 overflow-y-auto scrollbar-thin">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p className="kicker px-3 mb-2 text-[10.5px] font-bold tracking-wider text-muted">{group.label}</p>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) =>
                          `group relative flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-200 ${
                            isActive
                              ? 'bg-[var(--color-primary-soft)] border border-[var(--color-primary-bg)]/30 text-[var(--color-primary-text)] font-semibold shadow-sm'
                              : 'border border-transparent text-secondary hover:bg-[var(--color-surface)]/80 hover:text-[var(--color-text)] hover:translate-x-0.5'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span
                              aria-hidden="true"
                              className={`absolute left-0 top-1/2 -translate-y-1/2 w-[3.5px] rounded-r-full bg-[var(--color-primary-bg)] transition-all duration-200 ${
                                isActive ? 'h-5 opacity-100' : 'h-0 opacity-0'
                              }`}
                            />
                            <Icon
                              className={`w-4 h-4 flex-shrink-0 transition-transform duration-200 ${
                                isActive ? 'text-[var(--color-primary-text)] scale-105' : 'text-muted group-hover:text-[var(--color-text)]'
                              }`}
                              strokeWidth={isActive ? 2.2 : 1.75}
                            />
                            <span className="truncate">{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-[var(--color-border)] space-y-2">
          <Link
            to="/"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-surface-2)] border border-[var(--color-border)] text-xs font-medium text-secondary hover:text-[var(--color-text)] transition-colors"
          >
            <span className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-danger)]" aria-hidden="true" />
              Public Home
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 text-muted" />
          </Link>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden animate-overlay-in backdrop-blur-sm"
          style={{ background: 'var(--overlay)' }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main column */}
      <div className="flex-1 lg:ml-[240px] min-w-0 flex flex-col relative z-10">
        {/* Top bar — compact on phone, command-centric on laptop */}
        <header className="h-14 lg:h-16 sticky top-0 z-20 bg-[var(--color-surface)] border-b border-[var(--color-border)] flex items-center px-3 sm:px-6 gap-2 sm:gap-3 transition-colors duration-200">
          <Link
            to="/"
            className="lg:hidden flex items-center gap-1.5 mr-0.5 flex-shrink-0"
            aria-label="AirSense Home"
          >
            <span className="grid place-items-center w-8 h-8 rounded-lg bg-[var(--color-primary-bg)] text-[var(--color-primary-contrast)]">
              <AirSenseSidebarMark className="w-4 h-4" />
            </span>
          </Link>

          {/* Command palette trigger */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex items-center gap-2 flex-1 sm:flex-none sm:w-full sm:max-w-sm min-w-0 h-10 lg:h-9 px-3 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-2)]/70 hover:bg-[var(--color-surface-2)] text-left transition-all duration-200 hover:border-[var(--color-primary-bg)]/50 shadow-sm"
            title={`Open search (${kbdLabel})`}
          >
            <Search className="w-3.5 h-3.5 text-muted flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="text-[12.5px] sm:text-[13px] text-muted truncate flex-1">
              <span className="sm:hidden">Search…</span>
              <span className="hidden sm:inline">Search stations, hotspots, metrics…</span>
            </span>
            <kbd
              aria-hidden="true"
              className="mono-label text-[11px] uppercase text-muted bg-[var(--color-surface)] border border-[var(--color-border)] rounded-md px-1.5 py-0.5 hidden lg:block shadow-xs"
            >
              {kbdLabel}
            </kbd>
          </button>

          <div className="hidden sm:block flex-1" />

          {/* Theme Switcher */}
          <button
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            className="btn-ghost !p-2 rounded-xl hover:scale-105 active:scale-95 transition-all text-secondary hover:text-[var(--color-text)]"
            title="Toggle theme"
            aria-label="Toggle theme"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-[var(--color-prediction-text)]" strokeWidth={1.75} />
            ) : (
              <Moon className="w-4 h-4 text-[var(--color-primary-text)]" strokeWidth={1.75} />
            )}
          </button>

          {/* Notifications */}
          <NotificationCenter />

          {/* Profile Menu */}
          <div data-profile-menu className="relative">
            <button
              type="button"
              onClick={() => setShowProfile(!showProfile)}
              className="flex items-center gap-2 p-1 pl-1.5 pr-2 rounded-full hover:bg-[var(--color-surface-2)] border border-[var(--color-border)] transition-all duration-200"
              aria-expanded={showProfile}
            >
              <span
                aria-hidden="true"
                className="w-7 h-7 rounded-full grid place-items-center text-[12px] font-bold bg-[var(--color-primary-bg)] text-[var(--color-primary-contrast)] shadow-sm"
              >
                {(profile?.full_name || user?.email || 'U').charAt(0).toUpperCase()}
              </span>
              <span className="sr-only">Account menu: </span>
              <span className="text-[13px] font-medium text-[var(--color-text)] hidden sm:inline max-w-[100px] truncate">
                {profile?.full_name?.split(' ')[0] || 'User'}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`w-3.5 h-3.5 text-muted transition-transform duration-200 ${
                  showProfile ? 'rotate-180' : ''
                }`}
              />
            </button>
            {showProfile && (
              <div className="absolute top-full right-0 mt-2 w-60 surface shadow-popover z-50 p-1.5 animate-fade-in rounded-2xl border border-[var(--color-border)]">
                <div className="px-3.5 py-3 border-b border-[var(--color-border)]/70">
                  <p className="text-[13px] font-semibold text-[var(--color-text)]">{profile?.full_name || 'AirSense User'}</p>
                  <p className="text-[11px] text-muted truncate mt-0.5">{user?.email}</p>
                </div>
                <div className="p-1 space-y-0.5">
                  <NavLink
                    to="/settings"
                    onClick={() => setShowProfile(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[var(--color-surface-2)] text-[13px] text-secondary hover:text-[var(--color-text)] font-medium transition-colors"
                  >
                    Settings & Preferences
                  </NavLink>
                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[var(--color-border)] text-[13px] text-[var(--color-text-secondary)] dark:text-[var(--color-text-muted)] font-medium transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} /> Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Page content — safe-area bottom clearance for mobile thumb nav */}
        <main id="main-content" tabIndex={-1} className="flex-1 px-3.5 sm:px-6 py-4 sm:py-6 lg:py-8 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-8 focus:outline-none">
          <Outlet />
        </main>
      </div>

      {/* Mobile thumb-zone bottom tab bar (hidden on laptop/desktop lg+) */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-[var(--color-sidebar)] border-t border-[var(--color-border)] pb-[env(safe-area-inset-bottom)] no-print"
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {[
            { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
            { to: '/map', label: 'Map', icon: MapIcon },
            { to: '/aqi', label: 'AQI', icon: Gauge },
            { to: '/alerts', label: 'Alerts', icon: Bell },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 rounded-xl mx-0.5 my-1 text-[10.5px] font-medium transition-colors ${
                    isActive
                      ? 'text-[var(--color-primary-text)] bg-[var(--color-primary-soft)] font-semibold'
                      : 'text-muted hover:text-[var(--color-text)]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.2 : 1.75} />
                    <span className="leading-none">{tab.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex flex-col items-center justify-center gap-1 rounded-xl mx-0.5 my-1 text-[10.5px] font-medium text-muted hover:text-[var(--color-text)] transition-colors"
            aria-label="Open all navigation links"
          >
            <Menu className="w-[18px] h-[18px]" strokeWidth={1.75} />
            <span className="leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* Global command palette */}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
