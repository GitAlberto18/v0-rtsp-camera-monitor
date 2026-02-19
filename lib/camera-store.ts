import { promises as fs } from "fs"
import path from "path"
import type { Camera } from "./types"

const DATA_DIR = path.join(process.cwd(), "data")
const CAMERAS_FILE = path.join(DATA_DIR, "cameras.json")

async function ensureDataDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true })
  } catch {
    // directory exists
  }
}

export async function getCameras(): Promise<Camera[]> {
  await ensureDataDir()
  try {
    const data = await fs.readFile(CAMERAS_FILE, "utf-8")
    return JSON.parse(data)
  } catch {
    return []
  }
}

export async function saveCamera(camera: Camera): Promise<void> {
  const cameras = await getCameras()
  cameras.push(camera)
  await fs.writeFile(CAMERAS_FILE, JSON.stringify(cameras, null, 2))
}

export async function deleteCamera(id: string): Promise<void> {
  const cameras = await getCameras()
  const filtered = cameras.filter((c) => c.id !== id)
  await fs.writeFile(CAMERAS_FILE, JSON.stringify(filtered, null, 2))
}

export async function updateCamera(id: string, updates: Partial<Camera>): Promise<Camera | null> {
  const cameras = await getCameras()
  const index = cameras.findIndex((c) => c.id === id)
  if (index === -1) return null
  cameras[index] = { ...cameras[index], ...updates }
  await fs.writeFile(CAMERAS_FILE, JSON.stringify(cameras, null, 2))
  return cameras[index]
}
