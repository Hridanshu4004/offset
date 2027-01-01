/** "16:02:10" to seconds since midnight. */
export function parseClock(text: string): number {
  const m = /^(\d{2}):(\d{2}):(\d{2})$/.exec(text.trim())
  const [h, min, s] = m ? m.slice(1).map(Number) : []
  if (h === undefined || min === undefined || s === undefined || h > 23 || min > 59 || s > 59) {
    throw new Error(`Not a clock time (HH:MM:SS): "${text}"`)
  }
  return h * 3600 + min * 60 + s
}

export function formatClock(seconds: number): string {
  const day = ((seconds % 86400) + 86400) % 86400
  return [Math.floor(day / 3600), Math.floor(day / 60) % 60, day % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

/** The same flash seen by both cameras gives the dock clock's lead directly. */
export const offsetFromFlash = (desk: number, dock: number): number => dock - desk
