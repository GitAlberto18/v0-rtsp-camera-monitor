export interface Camera {
  id: string
  name: string
  username: string
  password: string
  ip: string
  port: number
  path: string
  recording: boolean
  recordingPath: string
  createdAt: string
}

export interface CameraFormData {
  name: string
  username: string
  password: string
  ip: string
  port: number
  path: string
  recordingPath: string
}

export function buildRtspUrl(camera: Camera): string {
  return `rtsp://${camera.username}:${camera.password}@${camera.ip}:${camera.port}${camera.path}`
}
