/** Resize on the uploader's device so storage and every later download are smaller. */
export async function prepareImageUpload(file: File, maxEdge = 1600): Promise<File> {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) {
    throw new Error("JPG, PNG, WebP, AVIF 사진을 선택해 주세요. 움직이는 사진과 SVG는 지원하지 않습니다.");
  }
  if (file.size > 15 * 1024 * 1024) throw new Error("15MB 이하 사진을 선택해 주세요.");
  const image = new Image();
  const source = URL.createObjectURL(file);
  try {
    image.src = source;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("사진을 읽을 수 없습니다.");
    const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("사진 변환을 지원하는 브라우저에서 다시 시도해 주세요.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      (result) => result ? resolve(result) : reject(new Error("사진 변환에 실패했습니다.")), "image/webp", 0.8,
    ));
    // Some browsers fall back to PNG when a requested encoder is unavailable.
    if (scale === 1 && blob.size >= file.size) return file;
    const extension = blob.type === "image/webp" ? "webp" : "png";
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.${extension}`, { type: blob.type, lastModified: file.lastModified });
  } finally {
    URL.revokeObjectURL(source);
  }
}
