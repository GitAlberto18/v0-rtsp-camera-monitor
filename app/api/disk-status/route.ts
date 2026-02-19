import { NextResponse } from "next/server"
import { execSync } from "child_process"

export async function GET() {
  try {
    // Get disk usage for the root partition
    const output = execSync(`df --output=size,used,avail -B1 / 2>/dev/null | tail -1`, {
      encoding: "utf-8",
    })
    const [totalStr, usedStr, availStr] = output.trim().split(/\s+/)
    const total = parseInt(totalStr, 10)
    const used = parseInt(usedStr, 10)
    const avail = parseInt(availStr, 10)

    return NextResponse.json({
      total,
      used,
      available: avail,
      percentUsed: Math.round((used / total) * 100),
    })
  } catch {
    return NextResponse.json({
      total: 0,
      used: 0,
      available: 0,
      percentUsed: 0,
      error: "Could not read disk status",
    })
  }
}
