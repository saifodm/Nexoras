const MAX_ARCHIVE_BYTES = 10 * 1024 * 1024
const MAX_ARCHIVE_ENTRIES = 150
const MAX_IMAGE_COUNT = 40
const MAX_IMAGE_BYTES = 2 * 1024 * 1024
const MAX_TOTAL_IMAGE_BYTES = 20 * 1024 * 1024
const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif'])

function getImageMimeType(bytes) {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.length >= 6) {
    const signature = String.fromCharCode(...bytes.slice(0, 6))
    if (signature === 'GIF87a' || signature === 'GIF89a') return 'image/gif'
  }
  if (bytes.length >= 12) {
    const riff = String.fromCharCode(...bytes.slice(0, 4))
    const webp = String.fromCharCode(...bytes.slice(8, 12))
    if (riff === 'RIFF' && webp === 'WEBP') return 'image/webp'
  }
  return ''
}

function getAssetKindFromArchivePath(path, fallbackKind) {
  const folders = path.split(/[\\/]/).slice(0, -1).map(part => part.toLowerCase())
  if (folders.some(part => ['emoji', 'emojis'].includes(part))) return 'emoji'
  if (folders.some(part => ['sticker', 'stickers'].includes(part))) return 'sticker'
  return fallbackKind === 'sticker' ? 'sticker' : 'emoji'
}

export async function extractCommunityAssetArchive(file, fallbackKind = 'emoji') {
  if (!file || !/\\.rar$/i.test(file.name || '')) throw new Error('Choose a .rar archive.')
  if (file.size > MAX_ARCHIVE_BYTES) throw new Error('RAR archives must be 10 MB or smaller.')
  if (file.size === 0) throw new Error('The selected RAR archive is empty.')

  const wasmResponse = await fetch(new URL('unrar.wasm', window.location.href))
  if (!wasmResponse.ok) throw new Error('The RAR extractor could not load. Restart Nexora and try again.')
  const wasmBinary = await wasmResponse.arrayBuffer()
  const archiveData = await file.arrayBuffer()
  const { createExtractorFromData } = await import('node-unrar-js/esm')
  const extractor = await createExtractorFromData({ wasmBinary, data: archiveData })
  const archive = extractor.getFileList()
  if (archive.arcHeader?.flags?.volume) throw new Error('Multi-part RAR archives are not supported.')
  const headers = [...archive.fileHeaders]
  if (headers.length > MAX_ARCHIVE_ENTRIES) throw new Error(`The archive has too many entries. Maximum: ${MAX_ARCHIVE_ENTRIES}.`)

  const candidates = headers.filter(header => {
    if (header.flags?.directory || header.flags?.encrypted) return false
    const extension = String(header.name || '').split('.').pop()?.toLowerCase()
    return IMAGE_EXTENSIONS.has(extension)
  })
  if (!candidates.length) throw new Error('No supported image files were found in the archive.')
  if (candidates.length > MAX_IMAGE_COUNT) throw new Error(`The archive contains too many images. Maximum: ${MAX_IMAGE_COUNT}.`)

  const declaredTotal = candidates.reduce((total, header) => total + (Number(header.unpSize) || 0), 0)
  if (candidates.some(header => Number(header.unpSize) > MAX_IMAGE_BYTES)) throw new Error('Each image must be 2 MB or smaller after extraction.')
  if (declaredTotal > MAX_TOTAL_IMAGE_BYTES) throw new Error('The extracted images exceed the 20 MB total limit.')
  if (candidates.some(header => header.flags?.encrypted)) throw new Error('Password-protected images are not supported.')

  const extracted = extractor.extract({ files: candidates.map(header => header.name) })
  const results = [...extracted.files]
  const assets = []
  let totalBytes = 0
  for (const result of results) {
    const bytes = result.extraction
    if (!(bytes instanceof Uint8Array) || !bytes.length) continue
    if (bytes.length > MAX_IMAGE_BYTES) throw new Error('An extracted image exceeds the 2 MB limit.')
    totalBytes += bytes.length
    if (totalBytes > MAX_TOTAL_IMAGE_BYTES) throw new Error('The extracted images exceed the 20 MB total limit.')
    const mimeType = getImageMimeType(bytes)
    if (!mimeType) continue
    const archivePath = result.fileHeader?.name || 'community-asset'
    const baseName = archivePath.split(/[\\/]/).pop().replace(/\\.[^.]+$/, '')
    const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType.slice(6)
    const safeName = baseName.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-|-$/g, '').slice(0, 32)
    const imageFile = new File([bytes], `${safeName || 'community-asset'}.${extension}`, { type: mimeType })
    assets.push({ file: imageFile, name: safeName || 'community-asset', kind: getAssetKindFromArchivePath(archivePath, fallbackKind) })
  }
  if (!assets.length) throw new Error('The archive did not contain valid PNG, JPG, WebP or GIF images.')
  return assets
}
