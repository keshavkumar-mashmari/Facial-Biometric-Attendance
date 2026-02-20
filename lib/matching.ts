/**
 * Face matching against roster.
 * Uses Euclidean distance between 128-d descriptors.
 * Roster loaded from localStorage (replace with API in Phase 5).
 */

import { loadRoster } from "./rosterStorage"

/** High confidence: distance below this = ready to approve */
export const THRESHOLD_HIGH = 0.5
/** Low confidence: distance above this = no match */
export const THRESHOLD_LOW = 0.65

export interface RosterStudent {
  id: string
  name: string
  descriptor: Float32Array
}

export interface MatchCandidate {
  studentId: string
  studentName: string
  distance: number
  confidence: number // 1 - distance (0-1, higher = better)
}

export interface MatchResult {
  best: MatchCandidate | null
  topCandidates: MatchCandidate[]
  isHighConfidence: boolean
  isMatch: boolean // true if best exists and distance <= THRESHOLD_LOW
}


/** Euclidean distance between two 128-d vectors */
function euclideanDistance(a: Float32Array, b: Float32Array): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i]
    sum += d * d
  }
  return Math.sqrt(sum)
}

/**
 * Find best match and top candidates for a face descriptor.
 * Uses roster from localStorage (enrolled students with real face descriptors).
 */
export function findBestMatchWithCandidates(
  queryDescriptor: Float32Array,
  roster?: RosterStudent[]
): MatchResult {
  const rosterToUse = roster ?? loadRoster()
  const candidates: MatchCandidate[] = rosterToUse.map((s) => {
    const distance = euclideanDistance(queryDescriptor, s.descriptor)
    return {
      studentId: s.id,
      studentName: s.name,
      distance,
      confidence: Math.max(0, 1 - distance),
    }
  })

  candidates.sort((a, b) => a.distance - b.distance)
  const topCandidates = candidates.slice(0, 3)
  const best = topCandidates[0] ?? null

  const isHighConfidence = best !== null && best.distance <= THRESHOLD_HIGH
  const isMatch = best !== null && best.distance <= THRESHOLD_LOW

  return {
    best,
    topCandidates,
    isHighConfidence,
    isMatch,
  }
}
