const RANGE_DAYS = { today: 1, '7d': 7, '30d': 30, '90d': 90 };

exports.isSupportedRange = (range) => range === 'all' || Object.hasOwn(RANGE_DAYS, range);

exports.getRangeWindow = (range, now = new Date()) => {
  if (range === 'all') return { start: null, end: now, bucketFormat: '%Y-%m' };
  if (!exports.isSupportedRange(range)) throw new Error('Unsupported date range');

  if (range === 'today') {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    return { start, end: now, bucketFormat: '%Y-%m-%d %H:00' };
  }

  const start = new Date(now.getTime() - RANGE_DAYS[range] * 24 * 60 * 60 * 1000);
  return { start, end: now, bucketFormat: range === '90d' ? '%Y-%U' : '%Y-%m-%d' };
};

exports.getDateMatch = (field, { start, end }) => (
  start ? { [field]: { $gte: start, $lte: end } } : {}
);
