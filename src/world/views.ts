// eye, point of interest and vertical field of view (metres / degrees).
export const views = [
  { name: '迎风望海', eye: [0, 4.4, 13.8], target: [0, 2.94, -6], fov: 43 },
  { name: '掠过浪尖', eye: [-4.2, 1.12, 8.4], target: [1.2, 2.2, -6], fov: 49 },
  { name: '云下俯瞰', eye: [9, 14.7, 18.5], target: [2.4, 1.1, -7], fov: 46 },
] as const

export function wrapView(i: number) {
  return ((i % views.length) + views.length) % views.length
}

export function framing(i: number, aspect: number) {
  const { eye, target, fov } = views[wrapView(i)]
  const narrow = Math.min(1, Math.max(0, (1.4 - aspect) / 0.9))
  // Back away on narrow screens, keeping the mast tip and keel in the frame.
  return {
    eye: [eye[0], eye[1] + narrow * 1.7, eye[2] + narrow * 6.6] as const,
    target: [target[0] + (4 - target[0]) * narrow, target[1] + narrow * 0.32, target[2]] as const,
    fov: fov + narrow * 5,
  }
}

export function pixelRatio(width: number, height: number, device: number) {
  return Math.min(device, 2, Math.sqrt(2_800_000 / Math.max(1, width * height)))
}

export const outlook = '海风邮局'
export function vista(aspect: number) {
  const narrow = Math.max(0, Math.min(1, (1.4 - aspect) / 0.94))
  return {
    eye: [-27 + 1.2 * narrow, 21 + 2 * narrow, 38 + 6 * narrow] as const,
    target: [-26 - 3.4 * narrow, 14.2, -16] as const,
    fov: 49 + narrow * 9,
  }
}
export const follow = { distance: 8.2, height: 2.32, fov: 57 }
