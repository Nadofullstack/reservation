/**
 * Réduit une image avant l'envoi : pages plus rapides, et position GPS effacée.
 * Une vidéo est renvoyée telle quelle. keepAlpha garde la transparence (logos).
 */
export async function shrink(file: File, maxSide = 1600, keepAlpha = false): Promise<Blob> {
  if (!file.type.startsWith('image/')) return file
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error(`« ${file.name} » ne peut pas être lue. Utilisez une image JPG, PNG ou WebP.`)
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')!
  if (!keepAlpha) {
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Image illisible'))), keepAlpha ? 'image/png' : 'image/jpeg', 0.84))
}
