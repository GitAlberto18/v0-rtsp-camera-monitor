import { NextResponse } from "next/server"
import { getCameras, updateCamera } from "@/lib/camera-store"
import { startRecording, stopRecording, isRecording } from "@/lib/stream-manager"

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const cameras = await getCameras()
    const camera = cameras.find((c) => c.id === id)

    if (!camera) {
      return NextResponse.json({ error: "Camera not found" }, { status: 404 })
    }

    await startRecording(camera)
    await updateCamera(id, { recording: true })
    return NextResponse.json({ recording: true })
  } catch (err) {
    console.error("[Record POST] Error:", err)
    return NextResponse.json({ error: "Failed to start recording" }, { status: 500 })
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    stopRecording(id)
    await updateCamera(id, { recording: false })
    return NextResponse.json({ recording: false })
  } catch (err) {
    console.error("[Record DELETE] Error:", err)
    return NextResponse.json({ error: "Failed to stop recording" }, { status: 500 })
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  return NextResponse.json({ recording: isRecording(id) })
}
