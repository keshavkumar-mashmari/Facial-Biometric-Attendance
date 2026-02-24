import { useState, useCallback } from "react"
import { ImagePlus, CheckCircle } from "lucide-react"
import type { CaptureStatus } from "@/components/camera-capture"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CameraCapture } from "@/components/camera-capture"
import { addReferenceFace, loadRoster } from "@/lib/rosterStorage"
import type { DetectedFaceWithDescriptor } from "@/lib/faceDetection"
import { addReferenceImage } from "@/lib/api"

interface AddFaceProps {
  selectedSchool?: { API_User_ID: string } | null
}

function dataURLtoBlob(dataUrl: string): Blob {
  const arr = dataUrl.split(",")
  const mime = arr[0].match(/:(.*?);/)?.[1] ?? "image/jpeg"
  const bstr = atob(arr[1])
  const u8arr = new Uint8Array(bstr.length)
  for (let i = 0; i < bstr.length; i++) u8arr[i] = bstr.charCodeAt(i)
  return new Blob([u8arr], { type: mime })
}

export function AddFace({ selectedSchool }: AddFaceProps) {
  const [studentId, setStudentId] = useState("")
  const [capturedDescriptor, setCapturedDescriptor] = useState<Float32Array | null>(null)
  const [capturedImageData, setCapturedImageData] = useState<string | null>(null)
  const [added, setAdded] = useState(false)
  const [error, setError] = useState("")
  const [captureKey, setCaptureKey] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const roster = loadRoster()

  const readyToAdd = capturedDescriptor !== null

  const handleCapture = useCallback((imageData: string, faces: DetectedFaceWithDescriptor[]) => {
    setError("")
    if (faces.length === 0) {
      setError("No face detected. Please ensure the face is clearly visible and try again.")
      return
    }
    if (faces.length > 1) {
      setError("Multiple faces detected. Please capture with only one person in frame.")
      return
    }
    setCapturedDescriptor(faces[0].descriptor)
    setCapturedImageData(imageData)
  }, [])

  const handleReset = useCallback(() => {
    setCapturedDescriptor(null)
    setCapturedImageData(null)
    setStudentId("")
    setAdded(false)
    setError("")
  }, [])

  const handleAddFace = useCallback(async () => {
    setError("")
    const trimmedId = studentId.trim()
    if (!trimmedId) {
      setError("Please enter the Student ID.")
      return
    }
    if (!capturedDescriptor || !capturedImageData) return

    const existing = roster.find((s) => s.id === trimmedId)
    if (!existing) {
      setError("Student ID not found in roster. Add a face only for enrolled students.")
      return
    }

    setIsSubmitting(true)
    try {
      addReferenceFace(trimmedId, capturedDescriptor)

      try {
        const blob = dataURLtoBlob(capturedImageData)
        const filename = `ref_${existing.name.replace(/\s+/g, "_")}_${trimmedId}_${Date.now()}.jpg`
        await addReferenceImage(trimmedId, blob, filename)
      } catch {
        // API may not be deployed; local roster update already done
      }

      setAdded(true)
      setTimeout(handleReset, 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add reference face")
    } finally {
      setIsSubmitting(false)
    }
  }, [studentId, capturedDescriptor, capturedImageData, handleReset, roster])

  return (
    <div className="flex w-full flex-col gap-6">
      <Card className="border-2 border-primary/20 shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-serif text-lg">
            <ImagePlus className="size-5" />
            Add a Face (Reference Image)
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Add an additional reference face for an existing student (e.g. after haircut or appearance
            change). The primary image is already in the database. Enter the Student ID, then capture
            the new reference face from the camera.
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Step 1: Student ID */}
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Step 1: Enter Student ID</h3>
            <Input
              id="addface-student-id"
              placeholder="e.g. 143"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            />
          </div>

          {/* Step 2: Capture reference face (secondary - primary already in DB) */}
          {studentId.trim() && (
            <div>
              <h3 className="mb-2 text-sm font-medium">Step 2: Capture reference face</h3>
              <p className="mb-2 text-xs text-muted-foreground">
                The primary image is already stored. Capture the new reference face from the camera.
              </p>
              <CameraCapture
                key={captureKey}
                status={"idle" as CaptureStatus}
                onCapture={handleCapture}
                onRefresh={() => {
                  setCapturedDescriptor(null)
                  setCapturedImageData(null)
                  setError("")
                  setCaptureKey((k) => k + 1)
                }}
              />
            </div>
          )}

          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          {readyToAdd && !added && (
            <div className="flex gap-3">
              <Button
                onClick={handleAddFace}
                disabled={isSubmitting}
                className="gap-2"
              >
                <ImagePlus className="size-4" />
                {isSubmitting ? "Adding..." : "Add Reference Face"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  handleReset()
                  setCaptureKey((k) => k + 1)
                }}
              >
                Start Over
              </Button>
            </div>
          )}

          {added && (
            <div className="flex items-center gap-2 rounded-lg bg-status-match/10 py-3 px-4 text-status-match">
              <CheckCircle className="size-5" />
              <span className="text-sm font-medium">Reference face added successfully!</span>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-sm text-muted-foreground">
        {roster.length} student{roster.length !== 1 ? "s" : ""} in roster.
      </p>
    </div>
  )
}
