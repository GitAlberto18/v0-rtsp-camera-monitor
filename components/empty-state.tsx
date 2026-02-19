"use client"

import { Camera } from "lucide-react"
import { AddCameraDialog } from "./add-camera-dialog"

interface EmptyStateProps {
  onCameraAdded: () => void
}

export function EmptyState({ onCameraAdded }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-24">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary">
        <Camera className="h-8 w-8 text-muted-foreground" />
      </div>
      <h2 className="mt-6 text-lg font-semibold text-foreground">
        Sin camaras configuradas
      </h2>
      <p className="mt-2 max-w-sm text-center text-sm text-muted-foreground">
        Agrega tu primera camara RTSP para empezar a monitorizar. Necesitaras la IP, usuario y contrasena de la camara.
      </p>
      <div className="mt-6">
        <AddCameraDialog onCameraAdded={onCameraAdded} />
      </div>
    </div>
  )
}
