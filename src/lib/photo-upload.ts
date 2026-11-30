const MAX_PHOTO_BYTES = 5 * 1024 * 1024

export const PHOTO_FILE_ACCEPT = "image/jpeg,image/png,.jpg,.jpeg,.png"
export const MAX_REVIEW_PHOTOS = 3

export function getPhotoFileError(file: File) {
  const isPhoto = file.type
    ? file.type === "image/jpeg" || file.type === "image/png"
    : /\.(jpe?g|png)$/i.test(file.name)
  if (!isPhoto) return "JPEG 또는 PNG 사진을 선택해 주세요."
  if (file.size === 0) return "내용이 있는 사진을 선택해 주세요."
  if (file.size > MAX_PHOTO_BYTES) return "사진은 한 장에 5 MiB까지 첨부할 수 있습니다."
  return null
}
