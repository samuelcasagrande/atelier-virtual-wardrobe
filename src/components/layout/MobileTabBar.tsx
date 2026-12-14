import { NavLink } from 'react-router-dom'
import { BookOpen, House, Layers, Shirt, Sparkles } from 'lucide-react'

const MOBILE_TABS = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/try-on', label: 'Try On', icon: Sparkles, end: false },
  { to: '/wardrobe', label: 'Wardrobe', icon: Shirt, end: false },
  { to: '/builder', label: 'Builder', icon: Layers, end: false },
  { to: '/lookbook', label: 'Lookbook', icon: BookOpen, end: false },
] as const

/**
 * Fixed 5-tab bottom navigation bar for mobile viewports (<768px),
 * strictly respecting `env(safe-area-inset-bottom)`.
 */
export function MobileTabBar() {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="pb-safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-surface/95 backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 px-1 pt-1.5">
        {MOBILE_TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 rounded-[8px] py-1.5 text-[10.5px] font-medium tracking-[0.02em] transition-studio ${
                isActive ? 'text-ink font-semibold' : 'text-caption hover:text-ink'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`h-[18px] w-[18px] ${
                    isActive ? 'stroke-[1.9] text-ink' : 'stroke-[1.5] text-icon-muted'
                  }`}
                />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
