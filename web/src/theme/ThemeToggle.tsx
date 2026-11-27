import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react'
import { HEADER_ICON_CLASS } from '@/components/layout/AppHeader'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { THEME_SETTINGS, type ThemeSetting } from './theme'
import { useTheme } from './useTheme'

const LABEL: Record<ThemeSetting, string> = { light: 'Light', dark: 'Dark', system: 'System' }
const ICON: Record<ThemeSetting, typeof SunIcon> = { light: SunIcon, dark: MoonIcon, system: MonitorIcon }

interface ThemeToggleProps {
  className?: string
}

/** One icon button that cycles light, dark, system; the icon and tooltip name the current setting. */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme()
  const next = THEME_SETTINGS[(THEME_SETTINGS.indexOf(theme) + 1) % THEME_SETTINGS.length] ?? 'light'
  const Icon = ICON[theme]
  return (
    <Button
      size="icon-sm"
      aria-label={`Theme: ${LABEL[theme]}`}
      title={`Theme: ${LABEL[theme]} (click for ${LABEL[next]})`}
      onClick={() => setTheme(next)}
      className={cn(HEADER_ICON_CLASS, className)}
      data-slot="theme-toggle"
    >
      <Icon aria-hidden />
    </Button>
  )
}
