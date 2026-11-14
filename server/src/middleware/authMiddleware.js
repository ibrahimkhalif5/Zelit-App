
const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async (req, res, next) => {
  const authorization = req.get('Authorization') || '';
  const [scheme, token, extraPart] = authorization.split(' ');
  if (scheme !== 'Bearer' || !token || extraPart) {
    return res.status(401).json({ error: 'No token, authorization denied' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ error: 'Token is invalid or expired' });
  }

  if (!decoded.userId) {
    return res.status(401).json({ error: 'Token is invalid or expired' });
  }

  const user = await User.findById(decoded.userId).select('username email role status');
  if (!user) {
    return res.status(401).json({ error: 'User account is no longer available' });
  }

  if (user.status === 'SUSPENDED') {
    return res.status(403).json({ error: 'This account is suspended. Contact support if you believe this is a mistake.', code: 'ACCOUNT_SUSPENDED' });
  }

  req.user = {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    role: user.role || 'USER',
    status: user.status || 'ACTIVE',
  };
  req.userId = req.user.id;
  return next();
};
