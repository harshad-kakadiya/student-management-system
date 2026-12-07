import { useEffect, useRef, useState } from 'react';
import ReactCrop, { centerCrop, convertToPixelCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import Modal from './Modal.jsx';
import { Spinner } from './States.jsx';

/** Admission form photo slot ≈ 119×132 */
export const PHOTO_ASPECT = 119 / 132;

function createInitialCrop(width, height) {
  return centerCrop(
    makeAspectCrop({ unit: '%', width: 72 }, PHOTO_ASPECT, width, height),
    width,
    height,
  );
}

/**
 * Crop the displayed image to a JPEG File using a react-image-crop selection.
 */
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

  const outputW = Math.round(sw);
  const outputH = Math.round(sh);
  canvas.width = outputW;
  canvas.height = outputH;

  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, outputW, outputH);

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

export default function ImageCropModal({ open, imageSrc, fileName, onCancel, onConfirm }) {
  const imgRef = useRef(null);
  const [crop, setCrop] = useState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setCrop(undefined);
    setBusy(false);
    setError('');
  }, [open, imageSrc]);

  const onImageLoad = (e) => {
    const { width, height } = e.currentTarget;
    setCrop(createInitialCrop(width, height));
  };

  const apply = async () => {
    const image = imgRef.current;
    if (!image || !crop?.width || !crop?.height || busy) return;
    setBusy(true);
    setError('');
    try {
      const file = await getCroppedImageFile(image, crop, fileName);
      onConfirm?.(file);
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
          <button type="button" className="btn-primary" onClick={apply} disabled={busy || !crop?.width}>
            {busy && <Spinner className="h-4 w-4" />} Use photo
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-ink-muted">
          Drag the box to move it, or drag the corners and edges to resize. Crop matches the admission form photo box.
        </p>

        <div className="photo-crop-stage">
          {imageSrc ? (
            <ReactCrop
              crop={crop}
              onChange={(next) => setCrop(next)}
              aspect={PHOTO_ASPECT}
              keepSelection
              ruleOfThirds
              className="photo-react-crop"
            >
              <img
                ref={imgRef}
                src={imageSrc}
                alt="Crop preview"
                onLoad={onImageLoad}
                className="photo-crop-image"
                draggable={false}
              />
            </ReactCrop>
          ) : null}
        </div>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}
      </div>
    </Modal>
  );
}
