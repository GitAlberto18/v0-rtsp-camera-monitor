import { NextResponse } from "next/server"
import { deleteCamera, getCameras } from "@/lib/camera-store"
import { stopStream, stopRecording } from "@/lib/stream-manager"

export async function GET(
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
    return NextResponse.json(camera)
  } catch (err) {
    console.error("[Camera GET] Error:", err)
    return NextResponse.json({ error: "Failed to get camera" }, { status: 500 })
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    stopStream(id)
    stopRecording(id)
    await deleteCamera(id)
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[Camera DELETE] Error:", err)
    return NextResponse.json({ error: "Failed to delete camera" }, { status: 500 })
  }
}
