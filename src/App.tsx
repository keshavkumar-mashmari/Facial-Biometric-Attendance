import { LoginForm } from "@/components/login-form"
import { AttendanceDashboard } from "@/components/attendance-dashboard"
import { useAuth } from "@/lib/authContext"

export default function App() {
  const { auth, isReady } = useAuth()

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    )
  }

  if (!auth) {
    return <LoginForm />
  }

  return (
    <AttendanceDashboard
      username={auth.username}
      onLogout={() => {}}
    />
  )
}
