import { spawn, type ChildProcess } from "child_process"
import path from "path"
import { promises as fs } from "fs"
import { buildRtspUrl, type Camera } from "./types"

const HLS_DIR = path.join(process.cwd(), "public", "streams")

// Track active FFmpeg processes
const activeStreams = new Map<string, ChildProcess>()
const activeRecordings = new Map<string, ChildProcess>()

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true })
}

export async function startStream(camera: Camera): Promise<string> {
  // If already streaming, return the existing path
  if (activeStreams.has(camera.id)) {
    return `/streams/${camera.id}/index.m3u8`
  }

  const streamDir = path.join(HLS_DIR, camera.id)
  await ensureDir(streamDir)

  const rtspUrl = buildRtspUrl(camera)
  const outputPath = path.join(streamDir, "index.m3u8")

  const ffmpeg = spawn("ffmpeg", [
    "-rtsp_transport", "tcp",
    "-i", rtspUrl,
    "-c:v", "libx264",
    "-preset", "ultrafast",
    "-tune", "zerolatency",
    "-c:a", "aac",
    "-f", "hls",
    "-hls_time", "2",
    "-hls_list_size", "3",
    "-hls_flags", "delete_segments+append_list",
    "-hls_segment_filename", path.join(streamDir, "segment_%03d.ts"),
    outputPath,
  ], { stdio: "pipe" })

  ffmpeg.stderr?.on("data", (data: Buffer) => {
    console.log(`[Stream ${camera.id}] ${data.toString().slice(0, 200)}`)
  })

  ffmpeg.on("close", (code) => {
    console.log(`[Stream ${camera.id}] FFmpeg exited with code ${code}`)
    activeStreams.delete(camera.id)
  })

  activeStreams.set(camera.id, ffmpeg)
  return `/streams/${camera.id}/index.m3u8`
}

export function stopStream(cameraId: string): void {
  const process = activeStreams.get(cameraId)
  if (process) {
    process.kill("SIGTERM")
    activeStreams.delete(cameraId)
  }
}

export async function startRecording(camera: Camera): Promise<void> {
  if (activeRecordings.has(camera.id)) return

  const recordDir = camera.recordingPath || path.join(process.cwd(), "recordings", camera.id)
  await ensureDir(recordDir)

  const rtspUrl = buildRtspUrl(camera)
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
  const outputFile = path.join(recordDir, `${camera.name}_${timestamp}.mp4`)

  const ffmpeg = spawn("ffmpeg", [
    "-rtsp_transport", "tcp",
    "-i", rtspUrl,
    "-c:v", "copy",
    "-c:a", "copy",
    "-f", "mp4",
    "-movflags", "+frag_keyframe+empty_moov",
    outputFile,
  ], { stdio: "pipe" })

  ffmpeg.stderr?.on("data", (data: Buffer) => {
    console.log(`[Recording ${camera.id}] ${data.toString().slice(0, 200)}`)
  })

  ffmpeg.on("close", (code) => {
    console.log(`[Recording ${camera.id}] FFmpeg exited with code ${code}`)
    activeRecordings.delete(camera.id)
  })

  activeRecordings.set(camera.id, ffmpeg)
}

export function stopRecording(cameraId: string): void {
  const process = activeRecordings.get(cameraId)
  if (process) {
    process.kill("SIGTERM")
    activeRecordings.delete(cameraId)
  }
}

export function isStreaming(cameraId: string): boolean {
  return activeStreams.has(cameraId)
}

export function isRecording(cameraId: string): boolean {
  return activeRecordings.has(cameraId)
}

export function stopAllStreams(): void {
  for (const [id] of activeStreams) {
    stopStream(id)
  }
  for (const [id] of activeRecordings) {
    stopRecording(id)
  }
}
