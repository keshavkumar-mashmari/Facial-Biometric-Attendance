"use client"

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react"
import { getSchools, getStudents, getStoredAuth, type SchoolRecord } from "./api"
import { syncFromApiStudents } from "./rosterStorage"

interface SchoolContextValue {
  schools: SchoolRecord[]
  selectedSchool: SchoolRecord | null
  setSelectedSchool: (s: SchoolRecord | null) => void
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

const SchoolContext = createContext<SchoolContextValue | null>(null)

export function SchoolProvider({ children }: { children: ReactNode }) {
  const [schools, setSchools] = useState<SchoolRecord[]>([])
  const [selectedSchool, setSelectedSchoolState] = useState<SchoolRecord | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!getStoredAuth()) return
    setLoading(true)
    setError(null)
    try {
      const data = await getSchools({ page: 1, limit: 100 })
      setSchools(data.records ?? [])
      if (data.records?.length === 1) {
        setSelectedSchoolState(data.records[0])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load schools")
      setSchools([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (getStoredAuth()) refresh()
  }, [refresh])

  // Sync students from API to local roster when school is selected (per DB_Dictionary_and_API_Contract)
  useEffect(() => {
    if (!selectedSchool || !getStoredAuth()) return
    getStudents({
      School_Name: selectedSchool.School_Name,
      Class_Name: selectedSchool.Class_Name,
      page: 1,
      limit: 500,
    })
      .then((data) => syncFromApiStudents(data.students ?? []))
      .catch(() => { /* ignore sync errors */ })
  }, [selectedSchool?.API_User_ID])

  const setSelectedSchool = useCallback((s: SchoolRecord | null) => {
    setSelectedSchoolState(s)
  }, [])

  return (
    <SchoolContext.Provider
      value={{ schools, selectedSchool, setSelectedSchool, loading, error, refresh }}
    >
      {children}
    </SchoolContext.Provider>
  )
}

export function useSchool() {
  const ctx = useContext(SchoolContext)
  if (!ctx) throw new Error("useSchool must be used within SchoolProvider")
  return ctx
}
