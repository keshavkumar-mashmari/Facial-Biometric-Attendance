import { useState, useCallback } from "react"
import { UserPlus, ScanFace } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DashboardHeader } from "@/components/dashboard-header"
import { CameraCapture, type CaptureStatus } from "@/components/camera-capture"
import { MatchResult } from "@/components/match-result"
import { EnrollStudent } from "@/components/enroll-student"
import type { DetectedFaceWithDescriptor } from "@/lib/faceDetection"
import { findBestMatchWithCandidates, type MatchCandidate } from "@/lib/matching"
import { loadRoster } from "@/lib/rosterStorage"

interface AttendanceDashboardProps {
  username: string
  onLogout: () => void
}

type ViewMode = "attendance" | "enroll"

export function AttendanceDashboard({ username, onLogout }: AttendanceDashboardProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("attendance")
  const [status, setStatus] = useState<CaptureStatus>("idle")
  const [matchedName, setMatchedName] = useState<string | null>(null)
  const [matchedId, setMatchedId] = useState<string | null>(null)
  const [confidence, setConfidence] = useState<number | null>(null)
  const [topCandidates, setTopCandidates] = useState<MatchCandidate[]>([])
  const [cameraKey, setCameraKey] = useState(0)

  const handleCapture = useCallback(
    (_imageData: string, faces: DetectedFaceWithDescriptor[]) => {
      setStatus("fetching")
      setMatchedName(null)
      setMatchedId(null)
      setConfidence(null)
      setTopCandidates([])

      if (faces.length === 0) {
        setStatus("no-match")
        return
      }

      const firstFace = faces[0]
      const { best, topCandidates: candidates, isMatch } = findBestMatchWithCandidates(firstFace.descriptor)
      setTopCandidates(candidates)

      if (best) {
        setConfidence(best.confidence)
        setMatchedName(best.studentName)
        setMatchedId(best.studentId)
      }
      setStatus(isMatch ? "match" : "no-match")
    },
    []
  )

  const handleRefresh = useCallback(() => {
    setStatus("idle")
    setMatchedName(null)
    setMatchedId(null)
    setConfidence(null)
    setTopCandidates([])
    setCameraKey((k) => k + 1)
  }, [])

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <DashboardHeader username={username} onLogout={onLogout} />

      {/* Tab: Attendance | Enroll */}
      <div className="flex shrink-0 justify-center gap-2 border-b border-border bg-card px-4 py-2">
        <Button
          variant={viewMode === "attendance" ? "default" : "ghost"}
          size="sm"
          onClick={() => setViewMode("attendance")}
          className="gap-2"
        >
          <ScanFace className="size-4" />
          Attendance
        </Button>
        <Button
          variant={viewMode === "enroll" ? "default" : "ghost"}
          size="sm"
          onClick={() => setViewMode("enroll")}
          className="gap-2"
        >
          <UserPlus className="size-4" />
          Enroll Student
        </Button>
      </div>

      <main className="relative flex flex-1 flex-col items-stretch gap-6 overflow-auto bg-gradient-to-b from-background to-secondary/30 p-4 md:px-6 md:py-8">
        {viewMode === "enroll" ? (
          <div className="mx-auto w-full max-w-2xl">
            <EnrollStudent />
          </div>
        ) : (
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 md:flex-row md:items-start">
          {/* Camera capture section */}
          <section
            className="flex flex-1 flex-col md:min-w-0 md:max-w-xl"
            aria-label="Camera capture area"
          >
            <h2 className="mb-3 font-serif text-lg font-semibold text-foreground">
              Camera
            </h2>
            <CameraCapture
              key={cameraKey}
              status={status}
              onCapture={handleCapture}
              onRefresh={handleRefresh}
            />
          </section>

          {/* Match result panel */}
          <aside
            className="flex w-full shrink-0 flex-col md:w-80 md:min-w-[320px]"
            aria-label="Recognition result"
          >
            <h2 className="mb-3 font-serif text-lg font-semibold text-foreground">
              Recognition Result
            </h2>
            <MatchResult
              status={status}
              matchedName={matchedName}
              matchedId={matchedId}
              confidence={confidence}
              topCandidates={topCandidates}
              rosterCount={loadRoster().length}
            />
          </aside>
        </div>
        )}
      </main>
    </div>
  )
}
