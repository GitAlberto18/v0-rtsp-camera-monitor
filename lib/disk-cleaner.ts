import { promises as fs } from "fs"
import path from "path"
import { execSync } from "child_process"

// Minimum free disk space threshold (in bytes). Default: 2 GB
const MIN_FREE_BYTES = 2 * 1024 * 1024 * 1024

// How many old files to delete per cleanup pass
const FILES_TO_DELETE_PER_PASS = 5

// Cleanup interval: every 60 seconds
const CLEANUP_INTERVAL_MS = 60_000

let cleanupTimer: ReturnType<typeof setInterval> | null = null

/**
 * Get free disk space for the given path (Linux).
 * Returns free bytes available.
 */
function getFreeDiskSpace(dirPath: string): number {
  try {
    // df outputs: Filesystem 1K-blocks Used Available Use% Mounted
    const output = execSync(`df --output=avail -B1 "${dirPath}" 2>/dev/null | tail -1`, {
      encoding: "utf-8",
    })
    return parseInt(output.trim(), 10) || 0
  } catch {
    // Fallback: try statvfs-like approach via /proc
    try {
      const output = execSync(`stat -f --format='%a %S' "${dirPath}"`, {
        encoding: "utf-8",
      })
      const [availBlocks, blockSize] = output.trim().split(" ").map(Number)
      return (availBlocks || 0) * (blockSize || 4096)
    } catch {
      return Infinity // Can't determine, skip cleanup
    }
  }
}

/**
 * Collect all .mp4 recording files in the given directories,
 * sorted by modification time (oldest first).
 */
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
          // File may have been deleted already
        }
      }
    } catch {
      // Directory may not exist yet
    }
  }

  // Sort oldest first
  files.sort((a, b) => a.mtimeMs - b.mtimeMs)
  return files
}

/**
 * Run a single cleanup pass:
 * 1. Check free disk space for each recording directory
 * 2. If below threshold, delete oldest recordings until we're above
 */
export async function cleanupOldRecordings(recordingDirs: string[]): Promise<number> {
  if (recordingDirs.length === 0) return 0

  // Use the first directory to check disk space (usually all on same partition)
  const checkDir = recordingDirs[0]
  let freeSpace = getFreeDiskSpace(checkDir)
  let deletedCount = 0

  if (freeSpace >= MIN_FREE_BYTES) {
    return 0 // Enough space
  }

  console.log(
    `[DiskCleaner] Low disk space: ${(freeSpace / 1024 / 1024 / 1024).toFixed(2)} GB free. ` +
    `Threshold: ${(MIN_FREE_BYTES / 1024 / 1024 / 1024).toFixed(2)} GB. Cleaning up...`
  )

  const files = await getRecordingFiles(recordingDirs)

  for (const file of files) {
    if (freeSpace >= MIN_FREE_BYTES) break
    if (deletedCount >= FILES_TO_DELETE_PER_PASS * 3) break // Safety limit

    try {
      const stat = await fs.stat(file.path)
      await fs.unlink(file.path)
      freeSpace += stat.size
      deletedCount++
      console.log(`[DiskCleaner] Deleted: ${file.path} (freed ${(stat.size / 1024 / 1024).toFixed(1)} MB)`)
    } catch {
      // File already gone
    }
  }

  if (deletedCount > 0) {
    console.log(
      `[DiskCleaner] Cleaned ${deletedCount} files. ` +
      `Free space now: ${(freeSpace / 1024 / 1024 / 1024).toFixed(2)} GB`
    )
  }

  return deletedCount
}

/**
 * Start background disk cleanup loop.
 * Runs every CLEANUP_INTERVAL_MS and checks all provided recording dirs.
 */
export function startDiskCleaner(getRecordingDirsFn: () => Promise<string[]>): void {
  if (cleanupTimer) return // Already running

  console.log("[DiskCleaner] Started background disk cleanup (checks every 60s, threshold: 2 GB)")

  cleanupTimer = setInterval(async () => {
    try {
      const dirs = await getRecordingDirsFn()
      await cleanupOldRecordings(dirs)
    } catch (err) {
      console.error("[DiskCleaner] Error during cleanup:", err)
    }
  }, CLEANUP_INTERVAL_MS)

  // Run once immediately
  ;(async () => {
    try {
      const dirs = await getRecordingDirsFn()
      await cleanupOldRecordings(dirs)
    } catch (err) {
      console.error("[DiskCleaner] Error during initial cleanup:", err)
    }
  })()
}

export function stopDiskCleaner(): void {
  if (cleanupTimer) {
    clearInterval(cleanupTimer)
    cleanupTimer = null
    console.log("[DiskCleaner] Stopped background disk cleanup")
  }
}
