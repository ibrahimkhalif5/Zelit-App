export default function PageHeader({ title, subtitle, action, className = '' }) {
  return (
    <header className={`page-header ${className}`.trim()}>
      <div className="page-header-copy">
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {action && <div className="page-header-action">{action}</div>}
    </header>
  );
}
