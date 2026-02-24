"use client"

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react"
import { getStoredAuth, login as apiLogin, logout as apiLogout, type AuthTokens } from "./api"

interface AuthContextValue {
  auth: AuthTokens | null
  login: (username: string, password: string) => Promise<void>
  logout: () => void
  isReady: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthTokens | null>(null)
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    setAuth(getStoredAuth())
    setIsReady(true)
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const tokens = await apiLogin(username, password)
    setAuth(tokens)
  }, [])

  const logout = useCallback(() => {
    apiLogout()
    setAuth(null)
  }, [])

  return (
    <AuthContext.Provider value={{ auth, login, logout, isReady }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}
