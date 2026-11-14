export default function ErrorMessage({ title = 'Something went wrong', children, action, className = '' }) {
  return (
    <div className={`alert alert-danger sonix-error ${className}`.trim()} role="alert">
      <strong className="sonix-error-title">{title}</strong>
      {children && <span className="sonix-error-description">{children}</span>}
      {action && <div className="sonix-error-action">{action}</div>}
    </div>
  );
}
