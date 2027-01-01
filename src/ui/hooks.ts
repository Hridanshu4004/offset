import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    setWidth(ref.current!.clientWidth)
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)))
    watch.observe(ref.current!)
    return () => watch.disconnect()
  }, [])
  return [ref, width] as const
}

/** Glide to a new value. Jumps straight there when reduced motion is on. */
export function useGlide(target: number, ms = 220) {
  const [shown, setShown] = useState(target)
  const at = useRef(target)
  useEffect(() => {
    const from = at.current
    const set = (v: number) => setShown((at.current = v))
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return set(target)
    const t0 = performance.now()
    let id = requestAnimationFrame(function frame(now) {
      const t = Math.min(1, Math.max(0, now - t0) / ms)
      set(from + (target - from) * (1 - (1 - t) ** 3))
      if (t < 1) id = requestAnimationFrame(frame)
    })
    return () => cancelAnimationFrame(id)
  }, [target, ms])
  return shown
}
/** Closing before unmount lets the browser restore focus to the opener. */
export function useDialog() {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return ref
}
