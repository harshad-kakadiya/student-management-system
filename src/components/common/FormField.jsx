import { forwardRef, useId } from 'react';

/** Label + input + error wrapper, compatible with react-hook-form `register`. */
export const TextField = forwardRef(function TextField({ label, error, hint, className = '', as = 'input', children, id, ...props }, ref) {
  const Tag = as;
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className={className}>
      {label && <label className="label" htmlFor={fieldId}>{label}</label>}
      <Tag id={fieldId} ref={ref} aria-invalid={error ? 'true' : undefined} className={`input ${error ? 'input-error' : ''}`} {...props}>
        {children}
      </Tag>
      {hint && !error && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
});
