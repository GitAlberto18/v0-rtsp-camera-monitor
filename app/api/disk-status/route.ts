import { NextResponse } from "next/server"
import { getDiskUsage } from "@/lib/disk-cleaner"

export async function GET() {
  try {
    const usage = await getDiskUsage()
    if (!usage) {
      return NextResponse.json({
        usedPercent: 0,
        freeGb: 0,
        totalGb: 0,
        available: false,
      })
    }
    return NextResponse.json({ ...usage, available: true })
  } catch {
    return NextResponse.json({
      usedPercent: 0,
      freeGb: 0,
      totalGb: 0,
      available: false,
    })
  }
}
