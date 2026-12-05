import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Save, Trash2 } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import settingsService from '../../services/settingsService.js';
import { useToast } from '../../context/ToastContext.jsx';
import { ErrorState, LoadingState, Spinner } from '../common/States.jsx';
import { REGISTER_BRAND } from '../../config/brand.js';
import { assetUrl, getErrorMessage } from '../../utils/helpers.js';

const MAX_LOGO_BYTES = 5 * 1024 * 1024;

export default function BrandingTab() {
  const toast = useToast();
  const fileRef = useRef(null);
  const { data: saved, setData: setSaved, loading, error, reload } = useFetch(
    () => settingsService.getBranding(),
    [],
  );

  const [name, setName] = useState('');
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [removeLogo, setRemoveLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState('');

  // Fill the form once the saved branding arrives.
  useEffect(() => {
    if (saved) setName(saved.instituteName || '');
  }, [saved]);

  useEffect(
    () => () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    },
    [logoPreview],
  );

  const currentLogo = removeLogo ? '' : logoPreview || assetUrl(saved?.logoUrl);
  const dirty =
    name.trim() !== (saved?.instituteName || '') || Boolean(logoFile) || removeLogo;

  const pickLogo = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      setFieldError('Please choose a JPEG, PNG, WEBP or GIF image.');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setFieldError('Logo must be smaller than 5 MB.');
      return;
    }
    setFieldError('');
    setLogoFile(file);
    setRemoveLogo(false);
    setLogoPreview(URL.createObjectURL(file));
  };

  const clearLogo = () => {
    setLogoFile(null);
    setLogoPreview('');
    setRemoveLogo(Boolean(saved?.logoUrl));
  };

  const reset = () => {
    setName(saved?.instituteName || '');
    setLogoFile(null);
    setLogoPreview('');
    setRemoveLogo(false);
    setFieldError('');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFieldError('Institute name is required.');
      return;
    }
    setFieldError('');
    setSaving(true);
    try {
      const next = await settingsService.updateBranding({
        instituteName: trimmed,
        logoFile,
        removeLogo,
      });
      setSaved(next);
      setLogoFile(null);
      setLogoPreview('');
      setRemoveLogo(false);
      toast.success('Branding saved. New registers will use this logo and name.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save branding.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !saved) {
    return (
      <div className="card">
        <LoadingState label="Loading branding…" />
      </div>
    );
  }
  if (error && !saved) {
    return (
      <div className="card">
        <ErrorState message={error} onRetry={reload} />
      </div>
    );
  }

  return (
    <form className="card overflow-hidden" onSubmit={onSubmit} noValidate>
      <div className="border-b border-line px-6 py-4">
        <h2 className="text-base font-bold text-ink">Register branding</h2>
        <p className="mt-0.5 text-sm text-ink-muted">
          The logo and name below are printed on the header of the attendance register PDF.
        </p>
      </div>

      <div className="grid gap-6 p-6 sm:grid-cols-[auto,1fr]">
        <div className="flex flex-col items-center gap-3">
          <span className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border border-line bg-canvas ring-4 ring-white shadow-card">
            {currentLogo ? (
              <img src={currentLogo} alt="Institute logo" className="h-full w-full object-contain" />
            ) : (
              <img src={REGISTER_BRAND.logoUrl} alt="Default logo" className="h-full w-full object-contain opacity-60" />
            )}
          </span>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={pickLogo} />
          <div className="flex gap-2">
            <button type="button" className="btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
              <ImagePlus className="h-4 w-4" /> {currentLogo ? 'Change' : 'Upload'}
            </button>
            {(logoFile || saved?.logoUrl) && !removeLogo && (
              <button type="button" className="btn-ghost btn-sm" onClick={clearLogo} aria-label="Remove logo">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
          <p className="text-center text-[11px] text-ink-muted">PNG / JPG / WEBP, max 5 MB.<br />Square or round logos look best.</p>
        </div>

        <div>
          <label className="label" htmlFor="institute-name">Institute name</label>
          <input
            id="institute-name"
            className={`input ${fieldError && !logoFile ? 'input-error' : ''}`}
            value={name}
            maxLength={40}
            placeholder="e.g. JBS Education"
            onChange={(e) => setName(e.target.value)}
          />
          <p className="mt-1 text-xs text-ink-muted">
            The first word is shown in navy and the rest in gold, e.g. “JBS Education”.
          </p>
          {fieldError && <p className="field-error">{fieldError}</p>}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-line bg-canvas px-6 py-4">
        <button type="button" className="btn-secondary" onClick={reset} disabled={!dirty || saving}>
          Reset
        </button>
        <button type="submit" className="btn-primary" disabled={!dirty || saving}>
          {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} Save changes
        </button>
      </div>
    </form>
  );
}

