"use client"

import { Shield } from "lucide-react"
import { AddCameraDialog } from "./add-camera-dialog"
import { DiskStatus } from "./disk-status"

interface DashboardHeaderProps {
  cameraCount: number
  onCameraAdded: () => void
}

export function DashboardHeader({ cameraCount, onCameraAdded }: DashboardHeaderProps) {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
            <Shield className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              NVR Monitor
            </h1>
            <p className="text-xs text-muted-foreground">
              {cameraCount} {cameraCount === 1 ? "camara configurada" : "camaras configuradas"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <DiskStatus />
          <AddCameraDialog onCameraAdded={onCameraAdded} />
        </div>
      </div>
    </header>
  )
}
