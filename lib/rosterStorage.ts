/**
 * Roster storage in localStorage.
 * Stores students with real face descriptors.
 * Replace with API in Phase 5.
 */

import type { RosterStudent } from "./matching"

const STORAGE_KEY = "face-attend-roster"

/** Serialize descriptor (Float32Array -> number[]) for JSON */
function descriptorToArray(d: Float32Array): number[] {
  return Array.from(d)
}

/** Deserialize descriptor (number[] -> Float32Array) */
function arrayToDescriptor(arr: number[]): Float32Array {
  return new Float32Array(arr)
}

interface StoredStudent {
  id: string
  name: string
  descriptor: number[]
}

export function loadRoster(): RosterStudent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: StoredStudent[] = JSON.parse(raw)
    return parsed.map((s) => ({
      id: s.id,
      name: s.name,
      descriptor: arrayToDescriptor(s.descriptor),
    }))
  } catch {
    return []
  }
}

export function saveRoster(students: RosterStudent[]): void {
  const toStore: StoredStudent[] = students.map((s) => ({
    id: s.id,
    name: s.name,
    descriptor: descriptorToArray(s.descriptor),
  }))
  localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore))
}

/**
 * Add a student to the roster. Returns false if student ID already exists (no duplicate created).
 */
export function addStudent(student: RosterStudent): boolean {
  const roster = loadRoster()
  const exists = roster.some((s) => s.id === student.id)
  if (exists) return false
  saveRoster([...roster, student])
  return true
}

export function removeStudent(studentId: string): void {
  const roster = loadRoster().filter((s) => s.id !== studentId)
  saveRoster(roster)
}
