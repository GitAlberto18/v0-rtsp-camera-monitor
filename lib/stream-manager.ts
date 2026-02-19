import path from "path"
import { promises as fs } from "fs"
import { buildRtspUrl, type Camera } from "./types"

// Catch any ffmpeg ENOENT that might slip through as uncaughtException
if (typeof process !== "undefined" && process.on) {
  process.on("uncaughtException", (err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT" && err.syscall?.startsWith("spawn")) {
      console.warn(`[StreamManager] Suppressed spawn ENOENT: ${err.path}`)
      return // swallow it, do NOT crash
    }
    // Re-throw anything else so the default handler picks it up
    throw err
  })
}

const HLS_DIR = path.join(process.cwd(), "public", "streams")

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const activeStreams = new Map<string, any>()
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const activeRecordings = new Map<string, any>()

let ffmpegPath: string | null = null
let ffmpegChecked = false

/**
 * Find the full path to ffmpeg binary. Returns null if not found.
 * Uses fs.access only (no child_process needed for the check itself).
 */
async function findFfmpeg(): Promise<string | null> {
  if (ffmpegChecked) return ffmpegPath
  ffmpegChecked = true

  const candidates = [
    "/usr/bin/ffmpeg",
    "/usr/local/bin/ffmpeg",
    "/snap/bin/ffmpeg",
    "/opt/homebrew/bin/ffmpeg",
  ]

  for (const p of candidates) {
    try {
      await fs.access(p, 0x1 /* fs.constants.X_OK */)
      ffmpegPath = p
      console.log(`[StreamManager] FFmpeg found: ${p}`)
      return p
    } catch {
      // not here
    }
  }

  console.warn("[StreamManager] FFmpeg not found at any known path. Streaming/recording disabled.")
  return null
}

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true })
}

/**
 * Spawn ffmpeg using its full path. Returns null if ffmpeg was not found.
 * Attaches error handler immediately to prevent uncaughtException.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function safeSpawn(ffmpegBin: string, args: string[]): any {
  try {
    // Dynamic require to avoid bundler issues
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { spawn } = require("child_process")
    const proc = spawn(ffmpegBin, args, { stdio: "pipe" })

    // Attach error handler SYNCHRONOUSLY to catch ENOENT
    proc.on("error", (err: Error) => {
      console.error("[StreamManager] FFmpeg process error:", err.message)
    })

    return proc
  } catch (err) {
    console.error("[StreamManager] Failed to spawn ffmpeg:", err)
    return null
  }
}

export async function startStream(camera: Camera): Promise<string> {
  const hlsPath = `/streams/${camera.id}/index.m3u8`

  const bin = await findFfmpeg()
  if (!bin) return hlsPath
  if (activeStreams.has(camera.id)) return hlsPath

  const streamDir = path.join(HLS_DIR, camera.id)
  await ensureDir(streamDir)

  const rtspUrl = buildRtspUrl(camera)
  const outputPath = path.join(streamDir, "index.m3u8")

  const ffmpeg = safeSpawn(bin, [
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
  ])

  if (!ffmpeg) return hlsPath

  ffmpeg.stderr?.on("data", (data: Buffer) => {
    // only log first 200 chars to avoid flooding
    const msg = data.toString().slice(0, 200)
    if (msg.includes("Error") || msg.includes("error")) {
      console.error(`[Stream ${camera.id}]`, msg)
    }
  })

  ffmpeg.on("close", (code) => {
    console.log(`[Stream ${camera.id}] exited code=${code}`)
    activeStreams.delete(camera.id)
  })

  activeStreams.set(camera.id, ffmpeg)
  return hlsPath
}

export function stopStream(cameraId: string): void {
  const proc = activeStreams.get(cameraId)
  if (proc) {
    proc.kill("SIGTERM")
    activeStreams.delete(cameraId)
  }
}

const SEGMENT_DURATION = 900 // 15 min

export async function startRecording(camera: Camera): Promise<void> {
  const bin = await findFfmpeg()
  if (!bin) return
  if (activeRecordings.has(camera.id)) return

  const recordDir = camera.recordingPath || path.join(process.cwd(), "recordings", camera.id)
  await ensureDir(recordDir)

  const rtspUrl = buildRtspUrl(camera)

  const ffmpeg = safeSpawn(bin, [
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
  ])

  if (!ffmpeg) return

  ffmpeg.stderr?.on("data", (data: Buffer) => {
    const msg = data.toString().slice(0, 200)
    if (msg.includes("Error") || msg.includes("error")) {
      console.error(`[Recording ${camera.id}]`, msg)
    }
  })

  ffmpeg.on("close", (code) => {
    console.log(`[Recording ${camera.id}] exited code=${code}`)
    activeRecordings.delete(camera.id)
    // Auto-restart on unexpected exit
    if (code !== null && code !== 0) {
      console.log(`[Recording ${camera.id}] Restarting in 5s...`)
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
    proc.kill("SIGKILL")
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
  for (const [id] of activeStreams) stopStream(id)
  for (const [id] of activeRecordings) stopRecording(id)
}
