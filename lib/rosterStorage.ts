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

/**
 * Add a reference face to an existing student. Averages the new descriptor with the existing one
 * for more robust matching. Returns false if student not found in roster.
 */
export function addReferenceFace(
  studentId: string,
  newDescriptor: Float32Array
): boolean {
  const roster = loadRoster()
  const idx = roster.findIndex((s) => s.id === studentId)
  if (idx < 0) return false
  const existing = roster[idx]
  const averaged = new Float32Array(existing.descriptor.length)
  for (let i = 0; i < existing.descriptor.length; i++) {
    averaged[i] = (existing.descriptor[i] + newDescriptor[i]) / 2
  }
  roster[idx] = { ...existing, descriptor: averaged }
  saveRoster(roster)
  return true
}

export function removeStudent(studentId: string): void {
  const roster = loadRoster().filter((s) => s.id !== studentId)
  saveRoster(roster)
}

/** Zero descriptor (128-d) used for API students until Add a Face is used */
const ZERO_DESCRIPTOR = new Float32Array(128)

/**
 * Sync students from API into roster. Adds new students with placeholder descriptor;
 * keeps existing students and their descriptors unchanged.
 */
export function syncFromApiStudents(
  students: { Student_ID: string; StudentName: string }[]
): number {
  const roster = loadRoster()
  const existingIds = new Set(roster.map((s) => s.id))
  let added = 0
  for (const s of students) {
    if (!existingIds.has(s.Student_ID)) {
      roster.push({
        id: s.Student_ID,
        name: s.StudentName,
        descriptor: new Float32Array(ZERO_DESCRIPTOR),
      })
      existingIds.add(s.Student_ID)
      added++
    }
  }
  if (added > 0) saveRoster(roster)
  return added
}
