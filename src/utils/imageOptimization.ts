const MAX_IMAGE_DIMENSION = 1600
const WEBP_QUALITY = 0.82

/**
 * Shrinks uploaded raster images before sending them to Storage.
 * SVG/GIF and unsupported browser formats are kept unchanged so animation and
 * vector quality are never lost.
 */
export async function optimizeImageUpload(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || /image\/(gif|svg\+xml|avif)/i.test(file.type)) return file
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof createImageBitmap !== 'function') return file

  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) {
      bitmap.close()
      return file
    }
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', WEBP_QUALITY))
    if (!blob || blob.size >= file.size) return file
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image'
    return new File([blob], `${baseName}.webp`, { type: 'image/webp', lastModified: file.lastModified })
  } catch {
    // Uploading the original is safer than blocking a product edit on a browser
    // that cannot decode or encode the selected image format.
    return file
  }
}
