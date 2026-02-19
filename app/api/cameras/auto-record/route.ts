import { NextResponse } from "next/server"
import { getCameras, updateCamera } from "@/lib/camera-store"
import { startRecording, isRecording } from "@/lib/stream-manager"
import { startDiskCleaner } from "@/lib/disk-cleaner"
import path from "path"

let initialized = false

/**
 * Called on app startup (from the client) to ensure all cameras
 * are recording continuously, and the disk cleaner is running.
 */
export async function POST() {
  const cameras = await getCameras()

  // Start recording for every camera that isn't already recording
  for (const camera of cameras) {
    if (!isRecording(camera.id)) {
      await startRecording(camera)
      await updateCamera(camera.id, { recording: true })
    }
  }

  // Start disk cleaner if not already running
  if (!initialized) {
    initialized = true
    startDiskCleaner(async () => {
      const cams = await getCameras()
      const dirs = cams.map((c) =>
        c.recordingPath || path.join(process.cwd(), "recordings", c.id)
      )
      // Deduplicate
      return [...new Set(dirs)]
    })
  }

  return NextResponse.json({
    started: cameras.length,
    message: `Recording ${cameras.length} cameras`,
  })
}
