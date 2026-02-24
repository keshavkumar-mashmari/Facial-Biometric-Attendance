import { useState, useCallback, useEffect } from "react"
import { ImagePlus, ScanFace } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DashboardHeader } from "@/components/dashboard-header"
import { CameraCapture, type CaptureStatus } from "@/components/camera-capture"
import { MatchResult } from "@/components/match-result"
import { AddFace } from "@/components/add-face"
import type { DetectedFaceWithDescriptor } from "@/lib/faceDetection"
import { findBestMatchWithCandidates, type MatchCandidate } from "@/lib/matching"
import { loadRoster } from "@/lib/rosterStorage"
import { useSchool } from "@/lib/schoolContext"
import { createAttendance } from "@/lib/api"

interface AttendanceDashboardProps {
  username: string
  onLogout: () => void
}

type ViewMode = "attendance" | "addface"

export function AttendanceDashboard({ username, onLogout }: AttendanceDashboardProps) {
  const {
    schools,
    selectedSchool,
    setSelectedSchool,
    loading: schoolsLoading,
    error: schoolsError,
    refresh: refreshSchools,
  } = useSchool()
  const [viewMode, setViewMode] = useState<ViewMode>("attendance")
  const [status, setStatus] = useState<CaptureStatus>("idle")
  const [matchedName, setMatchedName] = useState<string | null>(null)
  const [matchedId, setMatchedId] = useState<string | null>(null)
  const [confidence, setConfidence] = useState<number | null>(null)
  const [topCandidates, setTopCandidates] = useState<MatchCandidate[]>([])
  const [cameraKey, setCameraKey] = useState(0)
  const [attendanceError, setAttendanceError] = useState<string | null>(null)

  useEffect(() => {
    refreshSchools()
  }, [refreshSchools])

  const handleCapture = useCallback(
    async (imageData: string, faces: DetectedFaceWithDescriptor[]) => {
      setStatus("fetching")
      setMatchedName(null)
      setMatchedId(null)
      setConfidence(null)
      setTopCandidates([])
      setAttendanceError(null)

      if (faces.length === 0) {
        setStatus("no-match")
        if (selectedSchool) {
          try {
            const ts = new Date().toISOString()
            const filename = `capture_${Date.now()}.jpg`
            await createAttendance({
              API_User_ID: selectedSchool.API_User_ID,
              Upload_timestamp: ts,
              Matched_User_ID: null,
              Image_filename: filename,
              Image_storage_path: `${selectedSchool.Location_ID}/captured-images/${filename}`,
              match_outcome: "Negative",
              Status_Pending: "No",
              Latitude: 0,
              Longitude: 0,
            })
          } catch (err) {
            setAttendanceError(err instanceof Error ? err.message : "Failed to record attendance")
          }
        }
        return
      }

      const firstFace = faces[0]
      const { best, topCandidates: candidates, isMatch } = findBestMatchWithCandidates(
        firstFace.descriptor
      )
      setTopCandidates(candidates)

      if (best) {
        setConfidence(best.confidence)
        setMatchedName(best.studentName)
        setMatchedId(best.studentId)
      }
      setStatus(isMatch ? "match" : "no-match")

      if (selectedSchool) {
        try {
          const ts = new Date().toISOString()
          const filename = `capture_${Date.now()}.jpg`
          await createAttendance({
            API_User_ID: selectedSchool.API_User_ID,
            Upload_timestamp: ts,
            Matched_User_ID: best?.studentId ?? null,
            Image_filename: filename,
            Image_storage_path: `${selectedSchool.Location_ID}/captured-images/${filename}`,
            match_outcome: isMatch ? "Positive" : "Negative",
            Status_Pending: "No",
            Latitude: 0,
            Longitude: 0,
          })
        } catch (err) {
          setAttendanceError(err instanceof Error ? err.message : "Failed to record attendance")
        }
      }
    },
    [selectedSchool]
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

      {/* Tab: Attendance | Add a Face */}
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
          variant={viewMode === "addface" ? "default" : "ghost"}
          size="sm"
          onClick={() => setViewMode("addface")}
          className="gap-2"
        >
          <ImagePlus className="size-4" />
          Add a Face
        </Button>
      </div>

      {schoolsError && (
        <div className="mx-4 mt-2 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {schoolsError}
        </div>
      )}
      {!schoolsLoading && schools.length > 0 && !selectedSchool && (
        <div className="mx-4 mt-2 rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-2 text-sm text-amber-700 dark:text-amber-400">
          Select a school/class to record attendance.
        </div>
      )}
      {!schoolsLoading && schools.length > 1 && (
        <div className="mx-4 mt-2 flex flex-wrap items-center gap-2">
          <label className="text-sm font-medium text-foreground">School/Class:</label>
          <select
            className="rounded-md border border-input bg-background px-3 py-2 text-sm"
            value={selectedSchool?.API_User_ID ?? ""}
            onChange={(e) => {
              const s = schools.find((x) => x.API_User_ID === e.target.value)
              setSelectedSchool(s ?? null)
            }}
          >
            <option value="">-- Select --</option>
            {schools.map((s) => (
              <option key={s.API_User_ID} value={s.API_User_ID}>
                {s.School_Name} - {s.Class_Name}
              </option>
            ))}
          </select>
        </div>
      )}
      {attendanceError && (
        <div className="mx-4 mt-2 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {attendanceError}
        </div>
      )}
      <main className="relative flex flex-1 flex-col items-stretch gap-6 overflow-auto bg-gradient-to-b from-background to-secondary/30 p-4 md:px-6 md:py-8">
        {viewMode === "addface" ? (
          <div className="mx-auto w-full max-w-2xl">
            <AddFace selectedSchool={selectedSchool} />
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
