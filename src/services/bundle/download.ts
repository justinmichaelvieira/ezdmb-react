import { BundleArchiveError } from './limits'

export async function downloadBundle(url: string): Promise<Blob> {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new BundleArchiveError('Enter a valid HTTP or HTTPS bundle URL.')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new BundleArchiveError('Bundle URLs must use HTTP or HTTPS.')
  }

  try {
    const response = await fetch(parsed.toString())
    if (!response.ok) {
      throw new BundleArchiveError(`Could not download the bundle (HTTP ${response.status}).`)
    }
    return await response.blob()
  } catch (error) {
    if (error instanceof BundleArchiveError) throw error
    throw new BundleArchiveError('Could not download the bundle. Check CORS or network access and try importing the ZIP file instead.', { cause: error })
  }
}
