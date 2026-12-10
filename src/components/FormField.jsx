export default function FormField({
  label,
  id,
  hint,
  error,
  as = 'input',
  className = '',
  children,
  ...props
}) {
  const baseInput =
    'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-slate-400 transition-colors focus:border-amber focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500';

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
          {props.required && <span className="ml-0.5 text-red-500">*</span>}
        </label>
      )}
      {as === 'textarea' ? (
        <textarea id={id} className={`${baseInput} min-h-[84px] resize-y ${className}`} {...props} />
      ) : as === 'select' ? (
        <select id={id} className={`${baseInput} ${className}`} {...props}>
          {children}
        </select>
      ) : (
        <input id={id} className={`${baseInput} h-11 ${className}`} {...props} />
      )}
      {hint && !error && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
