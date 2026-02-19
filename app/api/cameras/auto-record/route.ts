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
  try {
    const cameras = await getCameras()

    // Start recording for every camera that isn't already recording
    let started = 0
    for (const camera of cameras) {
      try {
        if (!isRecording(camera.id)) {
          await startRecording(camera)
          await updateCamera(camera.id, { recording: true })
          started++
        }
      } catch (err) {
        console.error(`[AutoRecord] Failed for camera ${camera.name}:`, err)
      }
    }

    // Start disk cleaner if not already running
    if (!initialized) {
      initialized = true
      try {
        startDiskCleaner(async () => {
          const cams = await getCameras()
          const dirs = cams.map((c) =>
            c.recordingPath || path.join(process.cwd(), "recordings", c.id)
          )
          return [...new Set(dirs)]
        })
      } catch (err) {
        console.error("[AutoRecord] Failed to start disk cleaner:", err)
      }
    }

    return NextResponse.json({
      started,
      total: cameras.length,
      message: `Recording ${cameras.length} cameras`,
    })
  } catch (err) {
    console.error("[AutoRecord] Error:", err)
    return NextResponse.json({ error: "Failed to auto-record" }, { status: 500 })
  }
}
