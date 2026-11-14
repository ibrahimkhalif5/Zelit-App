export default function Button({
  variant = 'primary',
  size,
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const classes = ['btn', `btn-${variant}`, 'sonix-btn', size && `btn-${size}`, className]
    .filter(Boolean)
    .join(' ');

  return (
    <button className={classes} type={type} {...props}>
      {children}
    </button>
  );
}
