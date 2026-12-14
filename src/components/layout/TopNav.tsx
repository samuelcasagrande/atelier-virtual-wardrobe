import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  House,
  Layers,
  LogOut,
  Moon,
  Plus,
  Settings,
  Shirt,
  Sparkles,
  Sun,
} from 'lucide-react'
import { useTheme } from '@/contexts/ThemeContext'
import { useAuth } from '@/contexts/AuthContext'
import { extractFirstName } from '@/lib/formatters'

const PRIMARY_NAV_ITEMS = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/try-on', label: 'Try On', icon: Sparkles, end: false },
  { to: '/wardrobe', label: 'Wardrobe', icon: Shirt, end: false },
  { to: '/builder', label: 'Builder', icon: Layers, end: false },
  { to: '/lookbook', label: 'Lookbook', icon: BookOpen, end: false },
] as const

export function TopNav() {
  const { theme } = useTheme()
  const { user, profile, syncThemePreference, signOut } = useAuth()
  const navigate = useNavigate()

  const displayName = extractFirstName(
    profile?.display_name ||
      (user?.user_metadata?.given_name as string | undefined) ||
      (user?.user_metadata?.full_name as string | undefined) ||
      user?.email ||
      'SAMUEL'
  )

  const handleToggleTheme = () => {
    const next = theme === 'alabaster' ? 'obsidian' : 'alabaster'
    void syncThemePreference(next)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-10">
        {/* Left: Editorial Wordmark + Studio Location Caption */}
        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="flex items-baseline gap-2.5 rounded-[6px] py-1 transition-studio"
          >
            <span className="font-editorial text-[26px] leading-none tracking-[0.04em] text-ink">
              ATELIER
            </span>
            <span className="hidden text-[11px] font-medium tracking-[0.1em] text-caption uppercase xl:inline">
              Virtual Studio
            </span>
          </Link>
        </div>

        {/* Center: Desktop Primary 5-Destination Navigation */}
        <nav
          aria-label="Primary studio navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {PRIMARY_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[13.5px] font-medium transition-studio ${
                  isActive
                    ? 'bg-ink text-on-ink shadow-2xs'
                    : 'text-secondary hover:bg-studio-well/70 hover:text-ink'
                }`
              }
            >
              <Icon className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Right: Quick Add, Alabaster/Obsidian Theme Toggle, Profile & Settings */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/wardrobe/new')}
            className="hidden h-9 items-center gap-1.5 rounded-[8px] border border-hairline bg-surface px-3 text-xs font-medium text-ink transition-studio hover:bg-studio-well sm:inline-flex"
          >
            <Plus className="h-3.5 w-3.5 stroke-[1.75]" />
            <span>Add Item</span>
          </button>

          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={
              theme === 'alabaster'
                ? 'Switch to Obsidian Night theme'
                : 'Switch to Warm Alabaster theme'
            }
            title={
              theme === 'alabaster'
                ? 'Obsidian Night (Dark)'
                : 'Warm Alabaster (Light)'
            }
            className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-hairline bg-surface text-secondary transition-studio hover:bg-studio-well hover:text-ink"
          >
            {theme === 'alabaster' ? (
              <Moon className="h-4 w-4 stroke-[1.5]" />
            ) : (
              <Sun className="h-4 w-4 stroke-[1.5]" />
            )}
          </button>

          <NavLink
            to="/settings"
            aria-label="Profile, Mannequin & Settings"
            className={({ isActive }) =>
              `inline-flex h-9 items-center gap-2 rounded-full border px-2.5 text-xs font-semibold tracking-[0.06em] transition-studio ${
                isActive
                  ? 'border-ink bg-ink text-on-ink'
                  : 'border-hairline bg-surface text-ink hover:bg-studio-well'
              }`
            }
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-studio-well text-[10px] font-bold text-ink">
              {displayName.charAt(0)}
            </span>
            <span className="hidden sm:inline">{displayName}</span>
            <Settings className="h-3.5 w-3.5 stroke-[1.5] opacity-75" />
          </NavLink>

          {user && (
            <button
              type="button"
              onClick={() => void signOut()}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-caption transition-studio hover:bg-studio-well hover:text-ink"
            >
              <LogOut className="h-4 w-4 stroke-[1.5]" />
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
