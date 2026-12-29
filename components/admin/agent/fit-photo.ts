const LIMIT = 4.5 * 1024 * 1024; // the shop accepts 5 MB a photo
const LONGEST = 2400;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

/** Phone photos are often too big for the shop: those are made smaller, all others stay as they are. */
export const fitPhoto = async (file: File): Promise<File> => {
  if (ACCEPTED.includes(file.type) && file.size <= LIMIT) return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('This photo cannot be read. Use JPG, PNG or WEBP.');
  }
  const scale = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const paint = canvas.getContext('2d');
  if (paint) {
    paint.fillStyle = '#fff'; // JPEG has no transparency
    paint.fillRect(0, 0, canvas.width, canvas.height);
    paint.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  }
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
  if (!paint || !blob) throw new Error('This photo could not be made smaller. Choose one under 5 MB.');
  return new File([blob], `${file.name.replace(/\.[^.]+$/, '') || 'photo'}.jpg`, { type: 'image/jpeg' });
};
