import { NextResponse } from "next/server"
import { getCameras, saveCamera } from "@/lib/camera-store"
import { startRecording } from "@/lib/stream-manager"
import type { Camera } from "@/lib/types"

export async function GET() {
  try {
    const cameras = await getCameras()
    return NextResponse.json(cameras)
  } catch {
    return NextResponse.json([])
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()

    const camera: Camera = {
      id: crypto.randomUUID(),
      name: body.name || `Camera ${Date.now()}`,
      username: body.username,
      password: body.password,
      ip: body.ip,
      port: body.port || 554,
      path: body.path || "/stream1",
      recording: true,
      recordingPath: body.recordingPath || "",
      createdAt: new Date().toISOString(),
    }

    await saveCamera(camera)

    // Auto-start recording (non-blocking, won't crash if FFmpeg missing)
    startRecording(camera).catch((err) => {
      console.error(`[AutoRecord] Failed to start recording for ${camera.name}:`, err)
    })

    return NextResponse.json(camera, { status: 201 })
  } catch (err) {
    console.error("[Cameras POST] Error:", err)
    return NextResponse.json({ error: "Failed to add camera" }, { status: 500 })
  }
}
