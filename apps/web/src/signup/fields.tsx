import { useId } from 'react';

// Shared look for form controls. 44px min height for touch, 16px text so iOS does not zoom on focus.
export const controlClass =
  'min-h-11 rounded-lg border border-slate-700 bg-slate-900 px-3 text-base text-slate-100 placeholder:text-slate-500 focus:border-violet-400 focus:outline-none aria-invalid:border-rose-400';
export const inputClass = `${controlClass} w-full min-w-0`;

type TextFieldProps = React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string };

export function TextField({ label, error, ...input }: TextFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-200">{label}</label>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} className={inputClass} {...input} />
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

export function FieldError({ id, error }: { id?: string; error?: string }) {
  return error ? <p id={id} role="alert" className="text-sm text-rose-300">{error}</p> : null;
}
