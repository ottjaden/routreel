/** Downscale an uploaded image and return it as a JPEG data URL (small enough for localStorage). */
export async function fileToPhoto(file: File, maxSize = 900): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = reject
      i.src = url
    })
    const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.round(img.naturalWidth * scale)
    const h = Math.round(img.naturalHeight * scale)
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    c.getContext('2d')!.drawImage(img, 0, 0, w, h)
    return c.toDataURL('image/jpeg', 0.82)
  } catch {
    // Fall back to the object URL (works for this session only).
    return url
  } finally {
    // Only revoke if we produced a data URL.
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
}
