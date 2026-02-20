/**
 * Face detection and recognition using @vladmandic/face-api.
 * Load models once, then run detection and compute descriptors.
 */

import * as faceapi from "@vladmandic/face-api"

/** CDN base URL for face-api models (vladmandic fork). Use /models/face-api for local. */
const MODELS_BASE =
  typeof window !== "undefined"
    ? "https://cdn.jsdelivr.net/gh/vladmandic/face-api@master/model"
    : ""

let modelsLoaded = false

/**
 * Load TinyFaceDetector, FaceLandmark68TinyNet, and FaceRecognitionNet.
 * Call once before first detection (e.g. on app or dashboard mount).
 */
export async function loadFaceDetectionModels(): Promise<void> {
  if (modelsLoaded) return
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(MODELS_BASE),
    faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODELS_BASE),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODELS_BASE),
  ])
  modelsLoaded = true
}

/**
 * Result of face detection: bounding box and confidence score.
 */
export interface DetectedFace {
  box: { x: number; y: number; width: number; height: number }
  score: number
}

/**
 * Result of face detection with 128-d descriptor for matching.
 */
export interface DetectedFaceWithDescriptor extends DetectedFace {
  descriptor: Float32Array
}

/**
 * Detect all faces and compute 128-d descriptors.
 * Run after loading models.
 */
export async function detectFacesWithDescriptors(
  input: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement
): Promise<DetectedFaceWithDescriptor[]> {
  const options = new faceapi.TinyFaceDetectorOptions({
    inputSize: 416,
    scoreThreshold: 0.5,
  })
  const results = await faceapi
    .detectAllFaces(input, options)
    .withFaceLandmarks(true)
    .withFaceDescriptors()

  return results.map((r) => ({
    box: r.detection.box,
    score: r.detection.score,
    descriptor: r.descriptor,
  }))
}

/**
 * Detect all faces (no descriptors). Use for drawing boxes only.
 */
export async function detectFaces(
  input: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement
): Promise<DetectedFace[]> {
  const options = new faceapi.TinyFaceDetectorOptions({
    inputSize: 416,
    scoreThreshold: 0.5,
  })
  const detections = await faceapi.detectAllFaces(input, options)
  return detections.map((d) => ({ box: d.box, score: d.score }))
}

/**
 * Draw bounding boxes for each detection on the canvas.
 * Call after drawing the image to the canvas so boxes render on top.
 */
export function drawBoundingBoxes(
  canvas: HTMLCanvasElement,
  detections: DetectedFace[]
): void {
  const ctx = canvas.getContext("2d")
  if (!ctx || detections.length === 0) return

  const boxColor = "#16a34a" // status-match green
  const lineWidth = 3

  detections.forEach((det) => {
    const box = det.box
    ctx.strokeStyle = boxColor
    ctx.lineWidth = lineWidth
    ctx.strokeRect(box.x, box.y, box.width, box.height)
    const score = (det.score * 100).toFixed(0)
    ctx.fillStyle = boxColor
    ctx.font = "14px sans-serif"
    ctx.fillText(`${score}%`, box.x, box.y - 4)
  })
}

export type { faceapi }
