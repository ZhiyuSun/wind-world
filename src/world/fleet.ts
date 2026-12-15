// Local to the high-altitude waypoint. Keep the real hull and portrait
// tracking lens on the same drift, leaving the straight flight path clear.
export const moorings = [
  [-13, 124, -65, 1.12],
  [24, 116, -28, 0.83],
  [53, 144, -104, 1.26],
] as const

export const vesselX = (t: number, i: number) => moorings[i][0] + 3 * Math.cos(0.17 * t + i)
