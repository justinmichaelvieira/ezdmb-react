export interface BundleLimits {
  maxFiles: number
  maxUncompressedBytes: number
}

export const DEFAULT_BUNDLE_LIMITS: BundleLimits = {
  maxFiles: 1_000,
  maxUncompressedBytes: 1_000_000_000,
}

export class BundleArchiveError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'BundleArchiveError'
  }
}
