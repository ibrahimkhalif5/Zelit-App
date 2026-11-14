export default function AdminChart({ title, description, data = [], variant = 'line' }) {
  const width = 640;
  const height = 220;
  const padding = { top: 20, right: 18, bottom: 36, left: 34 };
  const values = data.map((point) => Number(point.count) || 0);
  const maxValue = Math.max(...values, 1);
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const pointX = (index) => padding.left + (data.length < 2 ? innerWidth / 2 : index * innerWidth / (data.length - 1));
  const pointY = (value) => padding.top + innerHeight - (value / maxValue) * innerHeight;
  const line = data.map((point, index) => `${pointX(index)},${pointY(Number(point.count) || 0)}`).join(' ');
  const labelIndexes = [...new Set([0, Math.floor((data.length - 1) / 2), data.length - 1])];

  return (
    <section className="admin-panel admin-chart-panel">
      <div className="admin-panel-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div></div>
      {data.length ? (
        <div className="admin-chart-wrap">
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title} chart`} preserveAspectRatio="none">
            {[0, 0.5, 1].map((fraction) => {
              const y = padding.top + innerHeight * fraction;
              return <line key={fraction} x1={padding.left} x2={width - padding.right} y1={y} y2={y} className="admin-chart-gridline" />;
            })}
            {variant === 'bar' ? data.map((point, index) => {
              const barWidth = Math.max(3, innerWidth / data.length * 0.55);
              const value = Number(point.count) || 0;
              return (
                <rect key={`${point.date}-${index}`} x={pointX(index) - barWidth / 2} y={pointY(value)} width={barWidth} height={padding.top + innerHeight - pointY(value)} rx="3" className="admin-chart-bar">
                  <title>{`${point.date}: ${value}`}</title>
                </rect>
              );
            }) : (
              <>
                <polygon points={`${padding.left},${padding.top + innerHeight} ${line} ${width - padding.right},${padding.top + innerHeight}`} className="admin-chart-area" />
                <polyline points={line} className="admin-chart-line" />
                {data.map((point, index) => (
                  <circle key={`${point.date}-${index}`} cx={pointX(index)} cy={pointY(Number(point.count) || 0)} r="3" className="admin-chart-point">
                    <title>{`${point.date}: ${point.count}`}</title>
                  </circle>
                ))}
              </>
            )}
            {labelIndexes.map((index) => data[index] && (
              <text key={index} x={pointX(index)} y={height - 10} textAnchor={index === 0 ? 'start' : index === data.length - 1 ? 'end' : 'middle'} className="admin-chart-label">{data[index].date}</text>
            ))}
          </svg>
          <div className="admin-chart-scale"><span>0</span><span>{maxValue.toLocaleString()}</span></div>
        </div>
      ) : <p className="admin-empty">No recorded events for this period.</p>}
    </section>
  );
}
