export const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.ico'] as const
export const VIDEO_EXTENSIONS = ['.mp4', '.m4v', '.mov', '.avi', '.mkv', '.webm', '.wmv', '.mpeg', '.mpg', '.3gp'] as const
export const TEXT_EXTENSIONS = ['.txt'] as const
export const PDF_EXTENSIONS = ['.pdf'] as const
export const PRESENTATION_EXTENSIONS = ['.ppt', '.pptx'] as const

export type ContentKind = 'image' | 'text' | 'video' | 'pdf' | 'web' | 'unavailable'

export function isWebUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim())
}

export function contentKindFromName(value: string): ContentKind | 'presentation' | null {
  if (isWebUrl(value)) {
    return 'web'
  }

  const normalized = value.trim().toLowerCase()
  const extension = normalized.slice(normalized.lastIndexOf('.'))
  if ((IMAGE_EXTENSIONS as readonly string[]).includes(extension)) return 'image'
  if ((TEXT_EXTENSIONS as readonly string[]).includes(extension)) return 'text'
  if ((VIDEO_EXTENSIONS as readonly string[]).includes(extension)) return 'video'
  if ((PDF_EXTENSIONS as readonly string[]).includes(extension)) return 'pdf'
  if ((PRESENTATION_EXTENSIONS as readonly string[]).includes(extension)) return 'presentation'
  return null
}

export function displayNameFromSource(source: string): string {
  if (isWebUrl(source)) {
    try {
      return new URL(source).hostname
    } catch {
      return source
    }
  }

  return source.split(/[\\/]/).pop() || source
}
