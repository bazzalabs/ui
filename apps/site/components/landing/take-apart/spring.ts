export type Spring = {
  value: number
  velocity: number
  target: number
  /** Seconds before it starts to move. */
  delay: number
}

export const spring = (value: number): Spring => ({
  value,
  velocity: 0,
  target: value,
  delay: 0,
})

/** Moves a spring along by `seconds`. False once it has come to rest. */
export function stepSpring(
  s: Spring,
  seconds: number,
  stiffness: number,
  damping: number,
) {
  if (s.delay > 0) {
    s.delay -= seconds
    return true
  }
  // Two half steps, so a slow frame can't throw it.
  const half = seconds / 2
  for (let i = 0; i < 2; i++) {
    s.velocity +=
      (stiffness * (s.target - s.value) - damping * s.velocity) * half
    s.value += s.velocity * half
  }
  if (Math.abs(s.target - s.value) < 0.0006 && Math.abs(s.velocity) < 0.004) {
    s.value = s.target
    s.velocity = 0
    return false
  }
  return true
}
