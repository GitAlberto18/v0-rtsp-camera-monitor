"use client"

import { CameraCard } from "./camera-card"
import type { Camera } from "@/lib/types"

interface CameraGridProps {
  cameras: Camera[]
  onCameraDeleted: () => void
}

export function CameraGrid({ cameras, onCameraDeleted }: CameraGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {cameras.map((camera) => (
        <CameraCard key={camera.id} camera={camera} onDeleted={onCameraDeleted} />
      ))}
    </div>
  )
}
