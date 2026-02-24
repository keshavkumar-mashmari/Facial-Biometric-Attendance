import { useEffect, useState } from "react"
import { format } from "date-fns"
import { LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Logo } from "@/components/logo"
import { useAuth } from "@/lib/authContext"

interface DashboardHeaderProps {
  username: string
  onLogout: () => void
}

export function DashboardHeader({ username, onLogout }: DashboardHeaderProps) {
  const { logout } = useAuth()
  const [now, setNow] = useState(new Date())

  const handleLogout = () => {
    logout()
    onLogout()
  }

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <header className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-4 border-b-4 border-primary bg-card px-4 py-3.5 shadow-md md:px-6">
      <Logo />
      <h1 className="truncate font-serif text-base font-semibold text-foreground sm:text-lg">
        Biometric Attendance
      </h1>

      <div className="flex shrink-0 items-center gap-2 md:gap-4">
        <div className="text-right">
          <p className="text-xs text-muted-foreground">
            {format(now, "EEEE, MMM d, yyyy")}
          </p>
          <p className="text-sm font-medium tabular-nums text-foreground">
            {format(now, "hh:mm:ss a")}
          </p>
        </div>

        <div className="hidden h-8 w-px shrink-0 bg-border md:block" aria-hidden="true" />

        <div className="hidden items-center gap-2 md:flex">
          <div className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {username.charAt(0).toUpperCase()}
          </div>
          <span className="text-sm font-medium text-foreground">{username}</span>
        </div>

        <Button variant="ghost" size="icon-sm" onClick={handleLogout} aria-label="Logout">
          <LogOut className="size-4" />
        </Button>
      </div>
    </header>
  )
}
