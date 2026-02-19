"use client"

import useSWR from "swr"
import { HardDrive } from "lucide-react"

interface DiskInfo {
  usedPercent: number
  freeGb: number
  totalGb: number
  available: boolean
}

const fetcher = (url: string) => fetch(url).then((r) => r.json())

export function DiskStatus() {
  const { data } = useSWR<DiskInfo>("/api/disk-status", fetcher, {
    refreshInterval: 30000,
  })

  if (!data || !data.available) return null

  const isLow = data.usedPercent > 85
  const isCritical = data.usedPercent > 95

  return (
    <div className="hidden items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 md:flex">
      <HardDrive
        className={`h-4 w-4 shrink-0 ${
          isCritical ? "text-destructive" : isLow ? "text-yellow-500" : "text-primary"
        }`}
      />
      <div className="flex flex-col gap-1 min-w-0">
        <div className="flex items-center justify-between gap-4 text-xs">
          <span className="text-muted-foreground">
            {data.freeGb.toFixed(1)} GB libres de {data.totalGb.toFixed(0)} GB
          </span>
          <span
            className={`font-medium ${
              isCritical ? "text-destructive" : isLow ? "text-yellow-500" : "text-foreground"
            }`}
          >
            {data.usedPercent}%
          </span>
        </div>
        <div className="h-1.5 w-full min-w-[120px] rounded-full bg-secondary overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              isCritical ? "bg-destructive" : isLow ? "bg-yellow-500" : "bg-primary"
            }`}
            style={{ width: `${data.usedPercent}%` }}
          />
        </div>
      </div>
    </div>
  )
}
