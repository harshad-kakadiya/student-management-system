import { useEffect, useRef, useState } from 'react';
import ReactCrop, { convertToPixelCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import Modal from './Modal.jsx';
import { Spinner } from './States.jsx';

const FULL_CROP = { unit: '%', x: 0, y: 0, width: 100, height: 100 };

function isFullCrop(crop) {
  if (!crop?.width || !crop?.height) return false;
  if (crop.unit === '%') {
    return (crop.x ?? 0) <= 0.75 && (crop.y ?? 0) <= 0.75 && crop.width >= 99 && crop.height >= 99;
  }
  return false;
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
  const [crop, setCrop] = useState(FULL_CROP);
  const [previewUrl, setPreviewUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const usingFull = isFullCrop(crop);

  useEffect(() => {
    if (!open) {
      setCrop(FULL_CROP);
      setPreviewUrl('');
      setBusy(false);
      setError('');
    } else {
      setCrop(FULL_CROP);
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
      if (usingFull && originalFile) {
        url = URL.createObjectURL(originalFile);
        if (!cancelled) setPreviewUrl(url);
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
  }, [open, crop, imageSrc, originalFile, usingFull]);

  const finishWithOriginal = () => {
    if (originalFile) onConfirm?.(originalFile);
  };

  const apply = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (usingFull && originalFile) {
        onConfirm?.(originalFile);
        return;
      }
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
            {busy && <Spinner className="h-4 w-4" />} {usingFull ? 'Use full photo' : 'Use cropped photo'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-xl text-sm text-ink-muted">
            Full original image is selected. Drag borders inward only if you want to crop — or tap Keep original.
          </p>
          <button
            type="button"
            className="btn-secondary btn-sm shrink-0"
            onClick={() => setCrop(FULL_CROP)}
            disabled={busy || usingFull}
          >
            Reset to full image
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
          <div className={`photo-crop-stage ${usingFull ? 'photo-crop-stage--full' : ''}`}>
            {imageSrc ? (
              <ReactCrop
                crop={crop}
                onChange={(next) => setCrop(next)}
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
                  onLoad={() => setCrop(FULL_CROP)}
                  className="photo-crop-image"
                  draggable={false}
                />
              </ReactCrop>
            ) : null}
          </div>

          <div className="flex flex-col items-center gap-2 sm:pt-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Result preview</p>
            <div className="flex h-[132px] w-[119px] items-center justify-center overflow-hidden rounded-xl border border-line bg-white shadow-sm">
              {previewUrl ? (
                <img src={previewUrl} alt="" className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="px-2 text-center text-[11px] text-ink-muted">Loading…</span>
              )}
            </div>
            <p className="text-center text-[11px] text-ink-muted">
              {usingFull ? 'Original (no crop)' : 'Cropped selection'}
            </p>
          </div>
        </div>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}
      </div>
    </Modal>
  );
}
