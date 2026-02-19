"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Plus } from "lucide-react"

interface AddCameraDialogProps {
  onCameraAdded: () => void
}

export function AddCameraDialog({ onCameraAdded }: AddCameraDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    name: "",
    username: "admin",
    password: "",
    ip: "",
    port: "554",
    path: "/stream1",
    recordingPath: "",
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const res = await fetch("/api/cameras", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          port: parseInt(form.port, 10),
        }),
      })

      if (res.ok) {
        setForm({
          name: "",
          username: "admin",
          password: "",
          ip: "",
          port: "554",
          path: "/stream1",
          recordingPath: "",
        })
        setOpen(false)
        onCameraAdded()
      }
    } catch (err) {
      console.error("Error adding camera:", err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="mr-2 h-4 w-4" />
          Agregar Camara
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-card border-border sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="text-foreground">Nueva Camara RTSP</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Introduce los datos de conexion de la camara.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="flex flex-col gap-4 py-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="name" className="text-foreground">
                Nombre
              </Label>
              <Input
                id="name"
                placeholder="Camara salon"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="bg-input border-border text-foreground"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="username" className="text-foreground">
                  Usuario
                </Label>
                <Input
                  id="username"
                  placeholder="admin"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="bg-input border-border text-foreground"
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="password" className="text-foreground">
                  Contrasena
                </Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="********"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="bg-input border-border text-foreground"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 flex flex-col gap-2">
                <Label htmlFor="ip" className="text-foreground">
                  IP de la Camara
                </Label>
                <Input
                  id="ip"
                  placeholder="192.168.1.100"
                  value={form.ip}
                  onChange={(e) => setForm({ ...form, ip: e.target.value })}
                  className="bg-input border-border text-foreground"
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="port" className="text-foreground">
                  Puerto
                </Label>
                <Input
                  id="port"
                  placeholder="554"
                  value={form.port}
                  onChange={(e) => setForm({ ...form, port: e.target.value })}
                  className="bg-input border-border text-foreground"
                  required
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="path" className="text-foreground">
                Ruta del Stream
              </Label>
              <Input
                id="path"
                placeholder="/stream1"
                value={form.path}
                onChange={(e) => setForm({ ...form, path: e.target.value })}
                className="bg-input border-border text-foreground"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="recordingPath" className="text-foreground">
                Ruta de Grabacion (local)
              </Label>
              <Input
                id="recordingPath"
                placeholder="/home/usuario/grabaciones/camara1"
                value={form.recordingPath}
                onChange={(e) => setForm({ ...form, recordingPath: e.target.value })}
                className="bg-input border-border text-foreground"
              />
              <p className="text-xs text-muted-foreground">
                Ruta absoluta en el servidor donde se guardaran las grabaciones
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="border-border text-foreground"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="bg-primary text-primary-foreground"
            >
              {loading ? "Agregando..." : "Agregar Camara"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
