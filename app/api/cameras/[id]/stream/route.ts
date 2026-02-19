import { NextResponse } from "next/server"
import { getCameras } from "@/lib/camera-store"
import { startStream, stopStream, isStreaming } from "@/lib/stream-manager"

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const cameras = await getCameras()
  const camera = cameras.find((c) => c.id === id)

  if (!camera) {
    return NextResponse.json({ error: "Camera not found" }, { status: 404 })
  }

  const hlsPath = await startStream(camera)
  return NextResponse.json({ streaming: true, hlsPath })
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  stopStream(id)
  return NextResponse.json({ streaming: false })
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  return NextResponse.json({ streaming: isStreaming(id) })
}
