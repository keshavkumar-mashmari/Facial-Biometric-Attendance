import { useState } from "react"
import { LoginForm } from "@/components/login-form"
import { AttendanceDashboard } from "@/components/attendance-dashboard"

export default function App() {
  const [user, setUser] = useState<string | null>(null)

  if (!user) {
    return <LoginForm onLogin={setUser} />
  }

  return (
    <AttendanceDashboard
      username={user}
      onLogout={() => setUser(null)}
    />
  )
}
