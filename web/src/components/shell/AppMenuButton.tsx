import { Menu } from 'lucide-react'
import { HeaderIconButton } from '@/components/layout/AppHeader'
import { useAppShell } from './app-shell-context'
import { APP_SIDEBAR_ID } from './AppSidebar'

/** Below 1024px the app sidebar is a drawer: this bar button opens it. Not drawn from 1024px up, where the sidebar sits beside the page. */
export function AppMenuButton() {
  const sidebar = useAppShell()?.sidebar
  if (!sidebar) return null
  return (
    <HeaderIconButton
      aria-label="Open app menu"
      aria-expanded={sidebar.drawerOpen}
      aria-controls={APP_SIDEBAR_ID}
      onClick={sidebar.openDrawer}
      className="lg:hidden"
    >
      <Menu aria-hidden />
    </HeaderIconButton>
  )
}
