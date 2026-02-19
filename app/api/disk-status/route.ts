import { NextResponse } from "next/server"

export async function GET() {
  try {
    const { execSync } = await import("child_process")
    const output = execSync(`df --output=size,used,avail -B1 / 2>/dev/null | tail -1`, {
      encoding: "utf-8",
    })
    const parts = output.trim().split(/\s+/)
    const total = parseInt(parts[0], 10)
    const used = parseInt(parts[1], 10)
    const avail = parseInt(parts[2], 10)

    if (isNaN(total) || isNaN(used) || isNaN(avail)) {
      throw new Error("Could not parse df output")
    }

    return NextResponse.json({
      total,
      used,
      available: avail,
      percentUsed: total > 0 ? Math.round((used / total) * 100) : 0,
    })
  } catch {
    // Return a fallback so the UI does not break
    return NextResponse.json({
      total: 0,
      used: 0,
      available: 0,
      percentUsed: 0,
      error: "Could not read disk status",
    })
  }
}
