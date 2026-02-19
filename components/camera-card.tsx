"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Video,
  VideoOff,
  Circle,
  Trash2,
  Maximize2,
  Wifi,
  WifiOff,
} from "lucide-react"
import type { Camera } from "@/lib/types"

interface CameraCardProps {
  camera: Camera
  onDeleted: () => void
}

export function CameraCard({ camera, onDeleted }: CameraCardProps) {
  const [streaming, setStreaming] = useState(false)
  const [hlsPath, setHlsPath] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  const initHls = useCallback(async (path: string) => {
    if (!videoRef.current) return
    const Hls = (await import("hls.js")).default
    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        liveSyncDurationCount: 1,
      })
      hls.loadSource(path)
      hls.attachMedia(videoRef.current)
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        videoRef.current?.play().catch(() => {})
      })
    } else if (videoRef.current.canPlayType("application/vnd.apple.mpegurl")) {
      videoRef.current.src = path
      videoRef.current.play().catch(() => {})
    }
  }, [])

  useEffect(() => {
    if (hlsPath && videoRef.current) {
      initHls(hlsPath)
    }
  }, [hlsPath, initHls])

  const toggleStream = async () => {
    setLoading(true)
    try {
      if (streaming) {
        await fetch(`/api/cameras/${camera.id}/stream`, { method: "DELETE" })
        setStreaming(false)
        setHlsPath(null)
      } else {
        const res = await fetch(`/api/cameras/${camera.id}/stream`, { method: "POST" })
        const data = await res.json()
        setStreaming(true)
        setTimeout(() => {
          setHlsPath(data.hlsPath)
        }, 3000)
      }
    } catch (err) {
      console.error("Stream error:", err)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      const res = await fetch(`/api/cameras/${camera.id}`, { method: "DELETE" })
      if (res.ok) {
        onDeleted()
      } else {
        console.error("Delete failed:", await res.text())
      }
    } catch (err) {
      console.error("Delete error:", err)
    } finally {
      setDeleting(false)
    }
  }

  const toggleFullscreen = () => {
    if (!fullscreen && cardRef.current) {
      cardRef.current.requestFullscreen?.()
      setFullscreen(true)
    } else if (document.fullscreenElement) {
      document.exitFullscreen?.()
      setFullscreen(false)
    }
  }

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) setFullscreen(false)
    }
    document.addEventListener("fullscreenchange", onFsChange)
    return () => document.removeEventListener("fullscreenchange", onFsChange)
  }, [])

  const rtspUrl = `rtsp://${camera.username}:****@${camera.ip}:${camera.port}${camera.path}`

  return (
    <Card
      ref={cardRef}
      className={`border-border bg-card overflow-hidden ${fullscreen ? "fixed inset-0 z-50 rounded-none" : ""}`}
    >
      {/* Video area */}
      <div className="relative aspect-video bg-secondary flex items-center justify-center overflow-hidden">
        {streaming && hlsPath ? (
          <video
            ref={videoRef}
            className="h-full w-full object-cover"
            muted
            playsInline
            autoPlay
          />
        ) : (
          <div className="flex flex-col items-center gap-3 text-muted-foreground">
            <VideoOff className="h-12 w-12" />
            <span className="text-sm">Sin vista previa</span>
          </div>
        )}

        {/* Overlay indicators */}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          {streaming ? (
            <span className="flex items-center gap-1.5 rounded-md bg-primary/20 px-2 py-1 text-xs font-medium text-primary">
              <Wifi className="h-3 w-3" />
              EN VIVO
            </span>
          ) : (
            <span className="flex items-center gap-1.5 rounded-md bg-secondary px-2 py-1 text-xs font-medium text-muted-foreground">
              <WifiOff className="h-3 w-3" />
              OFFLINE
            </span>
          )}
          {/* Always show REC since recording is always on */}
          <span className="flex items-center gap-1.5 rounded-md bg-destructive/20 px-2 py-1 text-xs font-medium text-destructive">
            <Circle className="h-3 w-3 fill-current animate-pulse" />
            REC
          </span>
        </div>

        {/* Fullscreen button */}
        <button
          onClick={toggleFullscreen}
          className="absolute top-3 right-3 rounded-md bg-secondary/80 p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          aria-label="Pantalla completa"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>

      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-semibold text-foreground">
              {camera.name}
            </h3>
            <p className="mt-0.5 truncate text-xs text-muted-foreground font-mono">
              {rtspUrl}
            </p>
            {camera.recordingPath && (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                Grabando en: {camera.recordingPath}
              </p>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="mt-3 flex items-center gap-2">
          <Button
            onClick={toggleStream}
            disabled={loading}
            size="sm"
            variant={streaming ? "outline" : "default"}
            className={
              streaming
                ? "border-border text-foreground hover:bg-secondary"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            }
          >
            {streaming ? (
              <>
                <VideoOff className="mr-1.5 h-3.5 w-3.5" />
                Detener
              </>
            ) : (
              <>
                <Video className="mr-1.5 h-3.5 w-3.5" />
                {loading ? "Conectando..." : "Ver Stream"}
              </>
            )}
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                className="border-destructive/50 text-destructive hover:bg-destructive hover:text-destructive-foreground"
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Eliminar
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-card border-border">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-foreground">
                  Eliminar camara
                </AlertDialogTitle>
                <AlertDialogDescription className="text-muted-foreground">
                  Se eliminara la camara &quot;{camera.name}&quot; y se detendra su grabacion. 
                  Los archivos ya grabados NO se eliminaran. Esta accion no se puede deshacer.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="border-border text-foreground">
                  Cancelar
                </AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDelete}
                  disabled={deleting}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {deleting ? "Eliminando..." : "Si, eliminar"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardContent>
    </Card>
  )
}
