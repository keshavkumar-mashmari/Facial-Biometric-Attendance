import { useState, useCallback } from "react"
import { UserPlus, CheckCircle } from "lucide-react"
import type { CaptureStatus } from "@/components/camera-capture"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CameraCapture } from "@/components/camera-capture"
import { addStudent, loadRoster } from "@/lib/rosterStorage"
import type { DetectedFaceWithDescriptor } from "@/lib/faceDetection"

interface EnrollStudentProps {
  onClose?: () => void
}

export function EnrollStudent({ onClose }: EnrollStudentProps) {
  const [capturedDescriptor, setCapturedDescriptor] = useState<Float32Array | null>(null)
  const [name, setName] = useState("")
  const [studentId, setStudentId] = useState("")
  const [enrolled, setEnrolled] = useState(false)
  const [error, setError] = useState("")
  const [enrollKey, setEnrollKey] = useState(0)
  const roster = loadRoster()

  const handleCapture = useCallback((_imageData: string, faces: DetectedFaceWithDescriptor[]) => {
    setError("")
    if (faces.length === 0) {
      setError("No face detected. Please ensure your face is clearly visible and try again.")
      return
    }
    if (faces.length > 1) {
      setError("Multiple faces detected. Please capture with only one person in frame.")
      return
    }
    setCapturedDescriptor(faces[0].descriptor)
  }, [])

  const handleReset = useCallback(() => {
    setCapturedDescriptor(null)
    setName("")
    setStudentId("")
    setEnrolled(false)
    setError("")
  }, [])

  const handleEnroll = useCallback(() => {
    setError("")
    if (!capturedDescriptor) return
    const trimmedName = name.trim()
    const trimmedId = studentId.trim()
    if (!trimmedName || !trimmedId) {
      setError("Please enter both name and student ID.")
      return
    }
    const added = addStudent({
      id: trimmedId,
      name: trimmedName,
      descriptor: capturedDescriptor,
    })
    if (!added) {
      setError("Student already registered. This student ID is already in the roster.")
      return
    }
    setEnrolled(true)
    setTimeout(handleReset, 2000)
  }, [capturedDescriptor, name, studentId, handleReset])

  return (
    <div className="flex w-full flex-col gap-6">
      <Card className="border-2 border-primary/20 shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-serif text-lg">
            <UserPlus className="size-5" />
            Enroll Student (Real Face)
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Capture the student&apos;s face, enter name and ID, then add to roster. Enrolled students
            will be used for face matching.
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Camera */}
          <div>
            <h3 className="mb-2 text-sm font-medium">Step 1: Capture face</h3>
            <CameraCapture
              key={enrollKey}
              status={"idle" as CaptureStatus}
              onCapture={handleCapture}
              onRefresh={() => {
                handleReset()
                setEnrollKey((k) => k + 1)
              }}
            />
          </div>

          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          {/* Form - show when face captured */}
          {capturedDescriptor && !enrolled && (
            <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-4">
              <h3 className="text-sm font-medium">Step 2: Enter details</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="enroll-name">Full Name</Label>
                  <Input
                    id="enroll-name"
                    placeholder="e.g. John Smith"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="enroll-id">Student ID</Label>
                  <Input
                    id="enroll-id"
                    placeholder="e.g. STU-2024-0001"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex gap-3">
                <Button onClick={handleEnroll} className="gap-2">
                  <UserPlus className="size-4" />
                  Add to Roster
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    handleReset()
                    setEnrollKey((k) => k + 1)
                  }}
                >
                  Capture Again
                </Button>
              </div>
            </div>
          )}

          {enrolled && (
            <div className="flex items-center gap-2 rounded-lg bg-status-match/10 py-3 px-4 text-status-match">
              <CheckCircle className="size-5" />
              <span className="text-sm font-medium">Student enrolled successfully!</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Current roster count */}
      <p className="text-sm text-muted-foreground">
        {roster.length} student{roster.length !== 1 ? "s" : ""} enrolled in roster.
      </p>
    </div>
  )
}
