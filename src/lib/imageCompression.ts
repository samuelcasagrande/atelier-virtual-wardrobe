export interface CompressedWebPResult {
  blob: Blob
  width: number
  height: number
  originalBytes: number
  compressedBytes: number
}

export interface CompressOptions {
  maxDimension?: number
  quality?: number
}

const SUPPORTED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
])

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(
        new Error(
          'Could not decode this image file. Please upload a JPG, PNG, or WebP photo.'
        )
      )
    }
    img.src = objectUrl
  })
}

/**
 * Converts and downscales a browser File to WebP (<= 1200px max dimension by default)
 * completely client-side before uploading to private Supabase Storage.
 */
export async function compressImageToWebP(
  file: File,
  options: CompressOptions = {}
): Promise<CompressedWebPResult> {
  const maxDimension = options.maxDimension ?? 1200
  const quality = options.quality ?? 0.86

  if (file.type && !SUPPORTED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    if (file.type.toLowerCase().includes('heic') || file.type.toLowerCase().includes('heif')) {
      throw new Error(
        'HEIC/HEIF photos cannot be decoded directly by all browsers. Please upload JPG, PNG, or WebP.'
      )
    }
  }

  let sourceWidth = 0
  let sourceHeight = 0
  let drawSource: CanvasImageSource

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file)
      sourceWidth = bitmap.width
      sourceHeight = bitmap.height
      drawSource = bitmap
    } catch {
      const img = await loadImageElement(file)
      sourceWidth = img.naturalWidth || img.width
      sourceHeight = img.naturalHeight || img.height
      drawSource = img
    }
  } else {
    const img = await loadImageElement(file)
    sourceWidth = img.naturalWidth || img.width
    sourceHeight = img.naturalHeight || img.height
    drawSource = img
  }

  if (!sourceWidth || !sourceHeight) {
    throw new Error('Invalid image dimensions.')
  }

  const longestEdge = Math.max(sourceWidth, sourceHeight)
  const scale = longestEdge > maxDimension ? maxDimension / longestEdge : 1
  const targetWidth = Math.max(1, Math.round(sourceWidth * scale))
  const targetHeight = Math.max(1, Math.round(sourceHeight * scale))

  const canvas = document.createElement('canvas')
  canvas.width = targetWidth
  canvas.height = targetHeight

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable in this browser.')
  }

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight)

  if ('close' in drawSource && typeof drawSource.close === 'function') {
    drawSource.close()
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) {
          resolve(result)
        } else {
          reject(new Error('Failed to encode WebP image.'))
        }
      },
      'image/webp',
      quality
    )
  })

  return {
    blob,
    width: targetWidth,
    height: targetHeight,
    originalBytes: file.size,
    compressedBytes: blob.size,
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${Math.round(kb)} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}
