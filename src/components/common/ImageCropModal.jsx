import { useEffect, useRef, useState } from 'react';
import ReactCrop, { centerCrop, convertToPixelCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import Modal from './Modal.jsx';
import { Spinner } from './States.jsx';

/** Admission-form photo slot (119×132) — crop frame matches printed form. */
export const PHOTO_CROP_ASPECT = 119 / 132;

function maxAspectCrop(mediaWidth, mediaHeight) {
  return centerCrop(
    makeAspectCrop({ unit: '%', width: 100 }, PHOTO_CROP_ASPECT, mediaWidth, mediaHeight),
    mediaWidth,
    mediaHeight,
  );
}

/** Load any photo URL (blob / data / remote) into a File for the cropper. */
export async function urlToImageFile(url, fileName = 'student-photo.jpg') {
  if (!url) throw new Error('No photo to crop.');

  const toFile = (blob) => {
    const type = blob.type && blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
    const base = String(fileName || 'student-photo').replace(/\.[^.]+$/, '') || 'student-photo';
    const ext = type.includes('png') ? 'png' : 'jpg';
    return new File([blob], `${base}.${ext}`, { type, lastModified: Date.now() });
  };

  if (/^(blob:|data:)/i.test(url)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Could not read the photo.');
    return toFile(await res.blob());
  }

  try {
    const res = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new Error('fetch failed');
    return toFile(await res.blob());
  } catch {
    const blob = await new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Could not read the photo.'));
            return;
          }
          ctx.drawImage(img, 0, 0);
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Could not read the photo.'))),
            'image/jpeg',
            0.95,
          );
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('Could not load the photo for cropping.'));
      img.src = url;
    });
    return toFile(blob);
  }
}

export async function getCroppedImageFile(image, crop, fileName = 'student-photo.jpg') {
  if (!image || !crop?.width || !crop?.height) {
    throw new Error('Could not crop the image.');
  }

  const pixelCrop = convertToPixelCrop(crop, image.width, image.height);
  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;

  const sx = Math.max(0, pixelCrop.x * scaleX);
  const sy = Math.max(0, pixelCrop.y * scaleY);
  const sw = Math.max(1, pixelCrop.width * scaleX);
  const sh = Math.max(1, pixelCrop.height * scaleY);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not crop the image.');

  canvas.width = Math.round(sw);
  canvas.height = Math.round(sh);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not create cropped image.'))),
      'image/jpeg',
      0.92,
    );
  });

  const base = String(fileName || 'student-photo').replace(/\.[^.]+$/, '') || 'student-photo';
  return new File([blob], `${base}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
}

export default function ImageCropModal({ open, imageSrc, fileName, originalFile, onCancel, onConfirm }) {
  const imgRef = useRef(null);
  const [crop, setCrop] = useState(undefined);
  const [previewUrl, setPreviewUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const resetCropToImage = () => {
    const image = imgRef.current;
    if (!image?.naturalWidth) return;
    setCrop(maxAspectCrop(image.naturalWidth, image.naturalHeight));
  };

  useEffect(() => {
    if (!open) {
      setCrop(undefined);
      setPreviewUrl('');
      setBusy(false);
      setError('');
    } else {
      setCrop(undefined);
      setBusy(false);
      setError('');
    }
  }, [open, imageSrc]);

  useEffect(() => {
    let cancelled = false;
    let url = '';

    const run = async () => {
      if (!open) {
        setPreviewUrl('');
        return;
      }
      const image = imgRef.current;
      if (!image?.complete || !crop?.width) {
        setPreviewUrl('');
        return;
      }
      try {
        const file = await getCroppedImageFile(image, crop, 'preview.jpg');
        if (cancelled) return;
        url = URL.createObjectURL(file);
        setPreviewUrl(url);
      } catch {
        if (!cancelled) setPreviewUrl('');
      }
    };

    const t = setTimeout(run, 50);
    return () => {
      cancelled = true;
      clearTimeout(t);
      if (url) URL.revokeObjectURL(url);
    };
  }, [open, crop, imageSrc]);

  const finishWithOriginal = () => {
    if (originalFile) onConfirm?.(originalFile);
  };

  const apply = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const image = imgRef.current;
      if (!image || !crop?.width) throw new Error('Could not crop the image.');
      onConfirm?.(await getCroppedImageFile(image, crop, fileName));
    } catch (err) {
      setError(err?.message || 'Could not crop the image.');
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Crop student photo"
      onClose={busy ? undefined : onCancel}
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn-secondary" onClick={finishWithOriginal} disabled={busy || !originalFile}>
            Keep original
          </button>
          <button type="button" className="btn-primary" onClick={apply} disabled={busy || !crop?.width}>
            {busy && <Spinner className="h-4 w-4" />} Use cropped photo
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-xl text-sm text-ink-muted">
            Drag the frame to fit the face. Crop matches the admission-form photo box so the top is not cut in preview.
          </p>
          <button type="button" className="btn-secondary btn-sm shrink-0" onClick={resetCropToImage} disabled={busy}>
            Reset crop
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
          <div className="photo-crop-stage">
            {imageSrc ? (
              <ReactCrop
                crop={crop}
                onChange={(next) => setCrop(next)}
                aspect={PHOTO_CROP_ASPECT}
                keepSelection
                minWidth={20}
                minHeight={20}
                className="photo-react-crop"
              >
                <img
                  ref={imgRef}
                  key={imageSrc}
                  src={imageSrc}
                  alt="Upload preview"
                  onLoad={resetCropToImage}
                  className="photo-crop-image"
                  draggable={false}
                  {...(/^https?:/i.test(imageSrc) ? { crossOrigin: 'anonymous' } : {})}
                />
              </ReactCrop>
            ) : null}
          </div>

          <div className="flex flex-col items-center gap-2 sm:pt-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Form preview</p>
            <div className="flex h-[132px] w-[119px] items-center justify-center overflow-hidden rounded-xl border border-line bg-white shadow-sm">
              {previewUrl ? (
                <img src={previewUrl} alt="" className="h-full w-full object-cover object-top" />
              ) : (
                <span className="px-2 text-center text-[11px] text-ink-muted">Loading…</span>
              )}
            </div>
            <p className="text-center text-[11px] text-ink-muted">Admission photo size</p>
          </div>
        </div>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}
      </div>
    </Modal>
  );
}
