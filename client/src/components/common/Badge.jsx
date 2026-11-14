export default function Badge({ variant = 'accent', className = '', children, ...props }) {
  return (
    <span className={`badge sonix-badge sonix-badge-${variant} ${className}`.trim()} {...props}>
      {children}
    </span>
  );
}
