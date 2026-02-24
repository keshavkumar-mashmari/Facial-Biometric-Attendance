import { UserCheck, UserX, Loader2 } from "lucide-react"
import type { CaptureStatus } from "@/components/camera-capture"
import { Card, CardContent } from "@/components/ui/card"
import type { MatchCandidate } from "@/lib/matching"

interface MatchResultProps {
  status: CaptureStatus
  matchedName: string | null
  matchedId: string | null
  confidence?: number | null
  topCandidates?: MatchCandidate[]
  rosterCount?: number
}

export function MatchResult({
  status,
  matchedName,
  matchedId,
  confidence,
  topCandidates = [],
  rosterCount = 0,
}: MatchResultProps) {
  return (
    <Card className="flex min-h-[280px] w-full flex-col border-2 border-border shadow-lg">
      <CardContent className="flex flex-1 flex-col py-6">
        {status === "idle" && !matchedName && (
          <div className="flex flex-col items-center justify-center gap-4 py-8 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-muted/80 ring-4 ring-muted">
              <UserCheck className="size-8 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-semibold text-foreground">
                Waiting for capture
              </p>
              <p className="text-sm text-muted-foreground">
                {rosterCount === 0
                  ? "No students in roster. Add students first, then use Add a Face for reference images."
                  : "Click \"Mark Attendance\" to capture and identify faces"}
              </p>
            </div>
          </div>
        )}

        {status === "fetching" && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-status-fetching/10">
              <Loader2 className="size-6 animate-spin text-status-fetching" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">
                Identifying face...
              </p>
              <p className="text-xs text-muted-foreground">
                Matching against enrolled records
              </p>
            </div>
          </div>
        )}

        {status === "match" && matchedName && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-status-match/10">
              <UserCheck className="size-6 text-status-match" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">
                {matchedName}
              </p>
              <p className="text-sm text-muted-foreground">
                ID: {matchedId}
              </p>
              {confidence != null && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Confidence: {(confidence * 100).toFixed(0)}%
                </p>
              )}
            </div>
            <div className="rounded-md bg-status-match/10 px-3 py-1">
              <p className="text-xs font-medium text-status-match">
                Attendance Marked
              </p>
            </div>
          </div>
        )}

        {status === "no-match" && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-status-no-match/10">
              <UserX className="size-6 text-status-no-match" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">
                No match found
              </p>
              <p className="text-xs text-muted-foreground">
                The captured face could not be identified
              </p>
            </div>
          </div>
        )}

        {/* Top candidates (for Phase 4 "Change match") */}
        {topCandidates.length > 0 && (status === "match" || status === "no-match") && (
          <div className="mt-4 border-t border-border pt-4">
            <h3 className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Top Candidates
            </h3>
            <div className="flex flex-col gap-2">
              {topCandidates.map((c) => (
                <div
                  key={c.studentId}
                  className="flex items-center justify-between rounded-md bg-muted px-3 py-2"
                >
                  <span className="text-sm text-foreground">{c.studentName}</span>
                  <span className="text-xs text-muted-foreground">
                    {(c.confidence * 100).toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Attendance log placeholder */}
        {status === "match" && matchedName && (
          <div className="mt-4 border-t border-border pt-4">
            <h3 className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Recent Activity
            </h3>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2">
                <span className="text-sm text-foreground">{matchedName}</span>
                <span className="text-xs text-muted-foreground">
                  {new Date().toLocaleTimeString()}
                </span>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
