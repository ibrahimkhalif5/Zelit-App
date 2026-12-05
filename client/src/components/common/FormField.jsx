export default function FormField({
  id,
  name,
  label,
  icon,
  trailingAction,
  className = '',
  labelClassName = 'form-label',
  ...inputProps
}) {
  const inputId = id || name;

  return (
    <div className={`sonix-field ${className}`.trim()}>
      <label className={labelClassName} htmlFor={inputId}>{label}</label>
      <div className={`sonix-input-wrap${icon ? ' has-icon' : ''}`}>
        {icon && <span className="sonix-input-icon" aria-hidden="true">{icon}</span>}
        <input
          className={`form-control sonix-input${icon ? ' with-icon' : ''}${trailingAction ? ' with-trailing-action' : ''}`}
          id={inputId}
          name={name}
          {...inputProps}
        />
        {trailingAction && <span className="sonix-input-trailing-action">{trailingAction}</span>}
      </div>
    </div>
  );
}
