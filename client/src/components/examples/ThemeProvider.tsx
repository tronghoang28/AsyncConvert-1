import { ThemeProvider, useTheme } from '../ThemeProvider'
import { Button } from '@/components/ui/button'
import { Moon, Sun } from 'lucide-react'

function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  
  return (
    <div className="flex items-center gap-4">
      <div className="text-sm text-muted-foreground">
        Current theme: {theme}
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setTheme(theme === "light" ? "dark" : "light")}
      >
        {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        Toggle Theme
      </Button>
    </div>
  )
}

export default function ThemeProviderExample() {
  return (
    <ThemeProvider defaultTheme="light">
      <div className="p-4 bg-background text-foreground border border-border rounded-lg">
        <ThemeToggle />
      </div>
    </ThemeProvider>
  )
}