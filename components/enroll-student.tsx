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
import { createStudentWithImage, getStudents, type SchoolRecord } from "@/lib/api"

interface EnrollStudentProps {
  onClose?: () => void
  selectedSchool: SchoolRecord | null
}

function dataURLtoBlob(dataUrl: string): Blob {
  const arr = dataUrl.split(",")
  const mime = arr[0].match(/:(.*?);/)?.[1] ?? "image/jpeg"
  const bstr = atob(arr[1])
  const u8arr = new Uint8Array(bstr.length)
  for (let i = 0; i < bstr.length; i++) u8arr[i] = bstr.charCodeAt(i)
  return new Blob([u8arr], { type: mime })
}

/** Average two 128-d descriptors for more robust matching */
function averageDescriptors(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(a.length)
  for (let i = 0; i < a.length; i++) out[i] = (a[i] + b[i]) / 2
  return out
}

export function EnrollStudent({ onClose, selectedSchool }: EnrollStudentProps) {
  const [primaryDescriptor, setPrimaryDescriptor] = useState<Float32Array | null>(null)
  const [primaryImageData, setPrimaryImageData] = useState<string | null>(null)
  const [secondaryDescriptor, setSecondaryDescriptor] = useState<Float32Array | null>(null)
  const [secondaryImageData, setSecondaryImageData] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [studentId, setStudentId] = useState("")
  const [enrolled, setEnrolled] = useState(false)
  const [error, setError] = useState("")
  const [enrollKey, setEnrollKey] = useState(0)
  const [secondaryKey, setSecondaryKey] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const roster = loadRoster()

  const primaryCaptured = primaryDescriptor !== null
  const secondaryCaptured = secondaryDescriptor !== null
  const readyToEnroll = primaryCaptured && secondaryCaptured

  const handlePrimaryCapture = useCallback((imageData: string, faces: DetectedFaceWithDescriptor[]) => {
    setError("")
    if (faces.length === 0) {
      setError("No face detected. Please ensure your face is clearly visible and try again.")
      return
    }
    if (faces.length > 1) {
      setError("Multiple faces detected. Please capture with only one person in frame.")
      return
    }
    setPrimaryDescriptor(faces[0].descriptor)
    setPrimaryImageData(imageData)
  }, [])

  const handleSecondaryCapture = useCallback((imageData: string, faces: DetectedFaceWithDescriptor[]) => {
    setError("")
    if (faces.length === 0) {
      setError("No face detected in secondary image. Please try again.")
      return
    }
    if (faces.length > 1) {
      setError("Multiple faces detected. Please capture with only one person in frame.")
      return
    }
    setSecondaryDescriptor(faces[0].descriptor)
    setSecondaryImageData(imageData)
  }, [])

  const handleReset = useCallback(() => {
    setPrimaryDescriptor(null)
    setPrimaryImageData(null)
    setSecondaryDescriptor(null)
    setSecondaryImageData(null)
    setName("")
    setStudentId("")
    setEnrolled(false)
    setError("")
  }, [])

  const handleEnroll = useCallback(async () => {
    setError("")
    if (!primaryDescriptor || !primaryImageData || !secondaryDescriptor) return
    const trimmedName = name.trim()
    const trimmedId = studentId.trim()
    if (!trimmedName) {
      setError("Please enter the student's full name.")
      return
    }
    if (!selectedSchool) {
      setError("Please select a school/class in the attendance view first.")
      return
    }

    if (trimmedId && roster.some((s) => s.id === trimmedId)) {
      setError("Student already registered. This student ID is already in the roster.")
      return
    }

    setIsSubmitting(true)
    try {
      const descriptor = averageDescriptors(primaryDescriptor, secondaryDescriptor)
      const blob = dataURLtoBlob(primaryImageData)
      const filename = `${trimmedName.replace(/\s+/g, "_")}_${Date.now()}.jpg`
      await createStudentWithImage(
        selectedSchool.School_Name,
        selectedSchool.Class_Name,
        trimmedName,
        blob,
        filename
      )
      const studentsRes = await getStudents({
        School_Name: selectedSchool.School_Name,
        Class_Name: selectedSchool.Class_Name,
        StudentName: trimmedName,
        limit: 1,
      })
      const newStudent = studentsRes.students?.[0]
      const apiStudentId = newStudent?.Student_ID ?? (trimmedId || `temp_${Date.now()}`)
      const added = addStudent({
        id: apiStudentId,
        name: trimmedName,
        descriptor,
      })
      if (!added && trimmedId && roster.some((s) => s.id === trimmedId)) {
        setError("Student already registered. This student ID is already in the roster.")
        setIsSubmitting(false)
        return
      }
      if (added || !trimmedId) {
        setEnrolled(true)
        setTimeout(handleReset, 2000)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add student")
    } finally {
      setIsSubmitting(false)
    }
  }, [
    primaryDescriptor,
    primaryImageData,
    secondaryDescriptor,
    name,
    studentId,
    handleReset,
    selectedSchool,
    roster,
  ])

  return (
    <div className="flex w-full flex-col gap-6">
      <Card className="border-2 border-primary/20 shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-serif text-lg">
            <UserPlus className="size-5" />
            Enroll Student (Real Face)
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Capture the student&apos;s face (primary and secondary), enter name, then add to roster.
            A school/class must be selected above. Enrolled students will be used for face matching.
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Step 1: Primary image */}
          <div>
            <h3 className="mb-2 text-sm font-medium">Step 1: Capture primary face</h3>
            <CameraCapture
              key={enrollKey}
              status={"idle" as CaptureStatus}
              onCapture={handlePrimaryCapture}
              onRefresh={() => {
                setPrimaryDescriptor(null)
                setPrimaryImageData(null)
                setSecondaryDescriptor(null)
                setSecondaryImageData(null)
                setError("")
                setEnrollKey((k) => k + 1)
                setSecondaryKey((k) => k + 1)
              }}
            />
          </div>

          {/* Step 2: Secondary image - shown after primary */}
          {primaryCaptured && !secondaryCaptured && (
            <div>
              <h3 className="mb-2 text-sm font-medium">
                Step 2: Capture secondary face (different angle or lighting)
              </h3>
              <CameraCapture
                key={secondaryKey}
                status={"idle" as CaptureStatus}
                onCapture={handleSecondaryCapture}
                onRefresh={() => {
                  setSecondaryDescriptor(null)
                  setSecondaryImageData(null)
                  setError("")
                  setSecondaryKey((k) => k + 1)
                }}
              />
            </div>
          )}

          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          {/* Form - show when both images captured */}
          {readyToEnroll && !enrolled && (
            <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-4">
              <h3 className="text-sm font-medium">Step 3: Enter details</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="enroll-name">Full Name *</Label>
                  <Input
                    id="enroll-name"
                    placeholder="e.g. John Smith"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="enroll-id">Student ID (optional, auto-assigned by API)</Label>
                  <Input
                    id="enroll-id"
                    placeholder="e.g. 143 or leave blank"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex gap-3">
                <Button
                  onClick={handleEnroll}
                  disabled={isSubmitting || !selectedSchool}
                  className="gap-2"
                >
                  <UserPlus className="size-4" />
                  {isSubmitting ? "Adding..." : "Add to Roster"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    handleReset()
                    setEnrollKey((k) => k + 1)
                    setSecondaryKey((k) => k + 1)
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
