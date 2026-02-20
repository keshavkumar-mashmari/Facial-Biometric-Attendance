import { useRef, useEffect, useState, useCallback } from "react"
import { Camera, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  loadFaceDetectionModels,
  detectFacesWithDescriptors,
  drawBoundingBoxes,
  type DetectedFaceWithDescriptor,
} from "@/lib/faceDetection"

export type CaptureStatus = "idle" | "fetching" | "match" | "no-match"

interface CameraCaptureProps {
  status: CaptureStatus
  onCapture: (imageData: string, faces: DetectedFaceWithDescriptor[]) => void
  onRefresh: () => void
}

const STATUS_RING_COLORS: Record<CaptureStatus, string> = {
  idle: "border-border",
  fetching: "border-status-fetching",
  match: "border-status-match",
  "no-match": "border-status-no-match",
}

const STATUS_LABELS: Record<CaptureStatus, string> = {
  idle: "Ready",
  fetching: "Processing...",
  match: "Match Found",
  "no-match": "No Match",
}

export function CameraCapture({ status, onCapture, onRefresh }: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [streamActive, setStreamActive] = useState(false)
  const [cameraError, setCameraError] = useState("")
  const [isDetecting, setIsDetecting] = useState(false)
  const [detectionError, setDetectionError] = useState("")
  const [snapshotWithBoxes, setSnapshotWithBoxes] = useState<string | null>(null)

  useEffect(() => {
    let stream: MediaStream | null = null

    const startCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: 640, height: 640 },
        })
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          setStreamActive(true)
          setCameraError("")
        }
      } catch {
        setCameraError("Unable to access camera. Please grant permission.")
      }
    }

    startCamera()

    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop())
      }
    }
  }, [])

  const captureImage = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) return

    const video = videoRef.current
    const canvas = canvasRef.current
    const size = Math.min(video.videoWidth, video.videoHeight)
    canvas.width = size
    canvas.height = size

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    setDetectionError("")
    setIsDetecting(true)

    try {
      const offsetX = (video.videoWidth - size) / 2
      const offsetY = (video.videoHeight - size) / 2
      ctx.drawImage(video, offsetX, offsetY, size, size, 0, 0, size, size)

      await loadFaceDetectionModels()
      const facesWithDescriptors = await detectFacesWithDescriptors(canvas)
      drawBoundingBoxes(canvas, facesWithDescriptors)

      const imageData = canvas.toDataURL("image/jpeg", 0.8)
      setSnapshotWithBoxes(imageData)
      onCapture(imageData, facesWithDescriptors)
    } catch (err) {
      setDetectionError(
        err instanceof Error ? err.message : "Face detection failed. Please try again."
      )
    } finally {
      setIsDetecting(false)
    }
  }, [onCapture])

  const handleRefresh = useCallback(() => {
    setSnapshotWithBoxes(null)
    setDetectionError("")
    onRefresh()
  }, [onRefresh])

  const ringColor = STATUS_RING_COLORS[status]
  const statusLabel = STATUS_LABELS[status]
  const busy = isDetecting || status === "fetching"

  return (
    <div className="flex w-full flex-col items-center gap-4">
      {/* Status indicator badge */}
      <div className="flex w-full items-center justify-center sm:justify-start">
        <div
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium shadow-sm ${
            status === "idle" && !snapshotWithBoxes
              ? "bg-muted text-muted-foreground"
              : status === "fetching"
                ? "bg-status-fetching/20 text-status-fetching animate-pulse"
                : status === "match"
                  ? "bg-status-match/20 text-status-match"
                  : "bg-status-no-match/20 text-status-no-match"
          }`}
        >
          <span
            className={`size-2 rounded-full ${
              status === "idle" && !snapshotWithBoxes
                ? "bg-muted-foreground"
                : status === "fetching"
                  ? "bg-status-fetching"
                  : status === "match"
                    ? "bg-status-match"
                    : "bg-status-no-match"
            }`}
          />
          {statusLabel}
        </div>
      </div>

      {/* Camera feed or snapshot with bounding boxes */}
      <div
        className={`relative aspect-square w-full max-w-full overflow-hidden rounded-xl border-4 bg-muted/50 shadow-lg ring-2 ring-black/5 transition-colors duration-300 sm:max-w-md md:max-w-lg ${ringColor}`}
      >
        {cameraError ? (
          <div className="flex size-full items-center justify-center bg-muted p-6 text-center">
            <div className="flex flex-col items-center gap-3">
              <Camera className="size-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">{cameraError}</p>
            </div>
          </div>
        ) : snapshotWithBoxes ? (
          <img
            src={snapshotWithBoxes}
            alt="Captured frame with face detections"
            className="size-full object-cover object-center"
          />
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="size-full object-cover object-center"
            aria-label="Camera feed for facial recognition"
          />
        )}

        {(isDetecting || status === "fetching") && (
          <div className="absolute inset-0 animate-pulse bg-status-fetching/10" />
        )}
      </div>

      {detectionError && (
        <p className="w-full text-center text-sm text-destructive" role="alert">
          {detectionError}
        </p>
      )}

      {/* Hidden canvas for capture + detection */}
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

      {/* Action buttons */}
      <div className="flex w-full flex-wrap items-center justify-center gap-3 pt-1">
        <Button
          size="lg"
          onClick={() => captureImage()}
          disabled={!streamActive || busy}
          className="gap-2 shadow-md"
        >
          <Camera className="size-4" />
          {isDetecting ? "Detecting faces..." : "Mark Attendance"}
        </Button>

        <Button
          variant="outline"
          size="lg"
          onClick={handleRefresh}
          disabled={busy}
          className="gap-2 border-2"
          aria-label="Refresh camera capture"
        >
          <RefreshCw className="size-4" />
          Refresh
        </Button>
      </div>
    </div>
  )
}
