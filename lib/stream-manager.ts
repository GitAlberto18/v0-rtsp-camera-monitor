import { spawn, execSync, type ChildProcess } from "child_process"
import path from "path"
import { promises as fs } from "fs"
import { buildRtspUrl, type Camera } from "./types"

const HLS_DIR = path.join(process.cwd(), "public", "streams")

// Track active FFmpeg processes
const activeStreams = new Map<string, ChildProcess>()
const activeRecordings = new Map<string, ChildProcess>()

let ffmpegAvailable: boolean | null = null

function isFfmpegInstalled(): boolean {
  if (ffmpegAvailable !== null) return ffmpegAvailable
  try {
    execSync("ffmpeg -version", { stdio: "ignore" })
    ffmpegAvailable = true
  } catch {
    ffmpegAvailable = false
    console.warn("[StreamManager] FFmpeg not found. Streaming and recording disabled.")
  }
  return ffmpegAvailable
}

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true })
}

export async function startStream(camera: Camera): Promise<string> {
  if (!isFfmpegInstalled()) {
    return `/streams/${camera.id}/index.m3u8`
  }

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

  ffmpeg.on("error", (err) => {
    console.error(`[Stream ${camera.id}] FFmpeg spawn error:`, err.message)
    activeStreams.delete(camera.id)
  })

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
  const proc = activeStreams.get(cameraId)
  if (proc) {
    proc.kill("SIGTERM")
    activeStreams.delete(cameraId)
  }
}

// --- Segmented recording (15 min segments) ---

const SEGMENT_DURATION = 900 // 15 minutes in seconds

export async function startRecording(camera: Camera): Promise<void> {
  if (!isFfmpegInstalled()) return
  if (activeRecordings.has(camera.id)) return

  const recordDir = camera.recordingPath || path.join(process.cwd(), "recordings", camera.id)
  await ensureDir(recordDir)

  const rtspUrl = buildRtspUrl(camera)

  // Uses segment muxer: creates a new .mp4 every SEGMENT_DURATION seconds
  const ffmpeg = spawn("ffmpeg", [
    "-rtsp_transport", "tcp",
    "-i", rtspUrl,
    "-c:v", "copy",
    "-c:a", "copy",
    "-f", "segment",
    "-segment_time", String(SEGMENT_DURATION),
    "-segment_format", "mp4",
    "-reset_timestamps", "1",
    "-strftime", "1",
    path.join(recordDir, `${camera.name}_%Y-%m-%d_%H-%M-%S.mp4`),
  ], { stdio: "pipe" })

  ffmpeg.on("error", (err) => {
    console.error(`[Recording ${camera.id}] FFmpeg spawn error:`, err.message)
    activeRecordings.delete(camera.id)
  })

  ffmpeg.stderr?.on("data", (data: Buffer) => {
    console.log(`[Recording ${camera.id}] ${data.toString().slice(0, 200)}`)
  })

  ffmpeg.on("close", (code) => {
    console.log(`[Recording ${camera.id}] FFmpeg exited with code ${code}`)
    activeRecordings.delete(camera.id)
    // Auto-restart recording after exit (unless intentionally stopped)
    if (code !== null && code !== 0) {
      console.log(`[Recording ${camera.id}] Restarting recording in 5s...`)
      setTimeout(() => {
        startRecording(camera).catch(() => {})
      }, 5000)
    }
  })

  activeRecordings.set(camera.id, ffmpeg)
}

export function stopRecording(cameraId: string): void {
  const proc = activeRecordings.get(cameraId)
  if (proc) {
    proc.kill("SIGKILL") // Use SIGKILL to prevent auto-restart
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
