import { Outlet } from 'react-router-dom'
import { TopNav } from '@/components/layout/TopNav'
import { MobileTabBar } from '@/components/layout/MobileTabBar'

export function StudioShell() {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <TopNav />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-6 pb-24 sm:px-8 sm:pt-8 md:pb-12 lg:px-10">
        <Outlet />
      </main>

      <MobileTabBar />
    </div>
  )
}
