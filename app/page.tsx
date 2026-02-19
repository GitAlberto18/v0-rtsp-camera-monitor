"use client"

import { useEffect, useRef } from "react"
import useSWR from "swr"
import type { Camera } from "@/lib/types"
import { DashboardHeader } from "@/components/dashboard-header"
import { CameraGrid } from "@/components/camera-grid"
import { EmptyState } from "@/components/empty-state"

const fetcher = (url: string) => fetch(url).then((res) => res.json())

export default function HomePage() {
  const { data: cameras, mutate } = useSWR<Camera[]>("/api/cameras", fetcher, {
    refreshInterval: 5000,
  })
  const autoRecordStarted = useRef(false)

  // On mount, ensure all cameras start recording + disk cleaner starts
  useEffect(() => {
    if (!autoRecordStarted.current) {
      autoRecordStarted.current = true
      fetch("/api/cameras/auto-record", { method: "POST" }).catch(() => {})
    }
  }, [])

  const refresh = () => mutate()

  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader
        cameraCount={cameras?.length ?? 0}
        onCameraAdded={refresh}
      />
      <main className="mx-auto max-w-7xl px-6 py-6">
        {cameras && cameras.length > 0 ? (
          <CameraGrid cameras={cameras} onCameraDeleted={refresh} />
        ) : (
          <EmptyState onCameraAdded={refresh} />
        )}
      </main>
    </div>
  )
}
