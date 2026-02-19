"use client"

import useSWR from "swr"
import { HardDrive } from "lucide-react"

interface DiskInfo {
  total: number
  used: number
  available: number
  percentUsed: number
  error?: string
}

const fetcher = (url: string) => fetch(url).then((r) => r.json())

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B"
  const units = ["B", "KB", "MB", "GB", "TB"]
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`
}

export function DiskStatus() {
  const { data } = useSWR<DiskInfo>("/api/disk-status", fetcher, {
    refreshInterval: 30000,
  })

  if (!data || data.error) return null

  const isLow = data.percentUsed > 85
  const isCritical = data.percentUsed > 95

  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-2">
      <HardDrive className={`h-4 w-4 shrink-0 ${isCritical ? "text-destructive" : isLow ? "text-yellow-500" : "text-primary"}`} />
      <div className="flex flex-col gap-1 min-w-0">
        <div className="flex items-center justify-between gap-4 text-xs">
          <span className="text-muted-foreground">
            {formatBytes(data.available)} libres de {formatBytes(data.total)}
          </span>
          <span className={`font-medium ${isCritical ? "text-destructive" : isLow ? "text-yellow-500" : "text-foreground"}`}>
            {data.percentUsed}%
          </span>
        </div>
        <div className="h-1.5 w-full min-w-[120px] rounded-full bg-secondary overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              isCritical ? "bg-destructive" : isLow ? "bg-yellow-500" : "bg-primary"
            }`}
            style={{ width: `${data.percentUsed}%` }}
          />
        </div>
      </div>
    </div>
  )
}
