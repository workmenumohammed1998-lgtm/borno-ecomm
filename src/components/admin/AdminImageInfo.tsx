import { useEffect, useState } from 'react'

interface Props {
  src: string
  label?: string
  file?: File | null
  className?: string
}

function shortName(src: string, label?: string, file?: File | null): string {
  if (file?.name) return file.name
  try {
    const value = decodeURIComponent(new URL(src, window.location.origin).pathname.split('/').pop() || '')
    if (value && value !== 'borno-logo.jpg') return value
  } catch { }
  return label || 'صورة'
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function AdminImageInfo({ src, label, file, className = '' }: Props) {
  const [dimensions, setDimensions] = useState('')

  useEffect(() => {
    if (!src) return
    const image = new Image()
    image.onload = () => setDimensions(`${image.naturalWidth}×${image.naturalHeight}`)
    image.src = src
    return () => { image.onload = null }
  }, [src])

  if (!src) return null

  return (
    <div className={`absolute bottom-1 left-1 right-1 z-10 flex min-w-0 items-center justify-between gap-1 rounded-md bg-black/65 px-1.5 py-1 text-[8px] leading-tight text-white backdrop-blur-sm ${className}`}>
      <span className="min-w-0 truncate" title={shortName(src, label, file)}>{shortName(src, label, file)}</span>
      <span className="shrink-0 whitespace-nowrap text-white/85">
        {dimensions || '—'}{file ? ` · ${formatBytes(file.size)}` : ''}
      </span>
    </div>
  )
}
