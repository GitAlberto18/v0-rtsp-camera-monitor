import { promises as fs } from "fs"
import path from "path"

const MIN_FREE_BYTES = 2 * 1024 * 1024 * 1024 // 2 GB
const FILES_TO_DELETE_PER_PASS = 15
const CLEANUP_INTERVAL_MS = 60_000

let cleanupTimer: ReturnType<typeof setInterval> | null = null

/**
 * Get free disk space. Returns Infinity if it cannot be determined (safe fallback).
 */
async function getFreeDiskSpace(dirPath: string): Promise<number> {
  try {
    const { execSync } = await import("child_process")
    const output = execSync(`df --output=avail -B1 "${dirPath}" 2>/dev/null | tail -1`, {
      encoding: "utf-8",
      timeout: 5000,
    })
    const val = parseInt(output.trim(), 10)
    return isNaN(val) ? Infinity : val
  } catch {
    return Infinity
  }
}

/**
 * Get disk usage percentage. Returns null if unavailable.
 */
export async function getDiskUsage(): Promise<{ usedPercent: number; freeGb: number; totalGb: number } | null> {
  try {
    const { execSync } = await import("child_process")
    const output = execSync("df / --output=pcent,avail,size -B1 2>/dev/null | tail -1", {
      encoding: "utf-8",
      timeout: 5000,
    })
    const parts = output.trim().split(/\s+/)
    if (parts.length >= 3) {
      const usedPercent = parseInt(parts[0].replace("%", ""), 10)
      const freeGb = parseInt(parts[1], 10) / (1024 * 1024 * 1024)
      const totalGb = parseInt(parts[2], 10) / (1024 * 1024 * 1024)
      return { usedPercent, freeGb, totalGb }
    }
    return null
  } catch {
    return null
  }
}

async function getRecordingFiles(dirs: string[]): Promise<{ path: string; mtimeMs: number }[]> {
  const files: { path: string; mtimeMs: number }[] = []

  for (const dir of dirs) {
    try {
      const entries = await fs.readdir(dir)
      for (const entry of entries) {
        if (!entry.endsWith(".mp4")) continue
        const fullPath = path.join(dir, entry)
        try {
          const stat = await fs.stat(fullPath)
          if (stat.isFile()) {
            files.push({ path: fullPath, mtimeMs: stat.mtimeMs })
          }
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore
    }
  }

  files.sort((a, b) => a.mtimeMs - b.mtimeMs)
  return files
}

export async function cleanupOldRecordings(recordingDirs: string[]): Promise<number> {
  if (recordingDirs.length === 0) return 0

  const checkDir = recordingDirs[0]
  let freeSpace = await getFreeDiskSpace(checkDir)
  let deletedCount = 0

  if (freeSpace >= MIN_FREE_BYTES) return 0

  console.log(
    `[DiskCleaner] Low space: ${(freeSpace / 1024 / 1024 / 1024).toFixed(2)} GB free. Cleaning...`
  )

  const files = await getRecordingFiles(recordingDirs)

  for (const file of files) {
    if (freeSpace >= MIN_FREE_BYTES) break
    if (deletedCount >= FILES_TO_DELETE_PER_PASS) break

    try {
      const stat = await fs.stat(file.path)
      await fs.unlink(file.path)
      freeSpace += stat.size
      deletedCount++
      console.log(`[DiskCleaner] Deleted: ${file.path} (freed ${(stat.size / 1024 / 1024).toFixed(1)} MB)`)
    } catch {
      // already gone
    }
  }

  return deletedCount
}

export function startDiskCleaner(getRecordingDirsFn: () => Promise<string[]>): void {
  if (cleanupTimer) return

  console.log("[DiskCleaner] Started (checks every 60s, threshold: 2 GB)")

  cleanupTimer = setInterval(async () => {
    try {
      const dirs = await getRecordingDirsFn()
      await cleanupOldRecordings(dirs)
    } catch (err) {
      console.error("[DiskCleaner] Error:", err)
    }
  }, CLEANUP_INTERVAL_MS)

  // First check after 10 seconds
  setTimeout(async () => {
    try {
      const dirs = await getRecordingDirsFn()
      await cleanupOldRecordings(dirs)
    } catch {
      // ignore
    }
  }, 10_000)
}

export function stopDiskCleaner(): void {
  if (cleanupTimer) {
    clearInterval(cleanupTimer)
    cleanupTimer = null
  }
}
