const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const isEmail = (value) => typeof value === 'string' && /^\S+@\S+\.\S+$/.test(value.trim());

exports.validateRegistration = (req) => {
  const { username, email, password } = req.body || {};
  if (!hasText(username) || !hasText(email) || !hasText(password)) {
    return 'Username, email and password are required';
  }
  if (username.trim().length < 3 || username.trim().length > 30) {
    return 'Username must be between 3 and 30 characters';
  }
  if (!isEmail(email)) {
    return 'A valid email address is required';
  }
  const passwordBytes = Buffer.byteLength(password, 'utf8');
  if (passwordBytes < 8 || passwordBytes > 72) {
    return 'Password must be between 8 and 72 UTF-8 bytes';
  }
  return null;
};

exports.validateLogin = (req) => {
  const { email, password } = req.body || {};
  if (!hasText(email) || !hasText(password)) {
    return 'Email and password are required';
  }
  if (!isEmail(email)) return 'A valid email address is required';
  return null;
};

exports.validateProfileUpdate = (req) => {
  const { username, email } = req.body || {};
  if (!hasText(username) || !hasText(email)) return 'Username and email are required';
  if (username.trim().length < 3 || username.trim().length > 30) {
    return 'Username must be between 3 and 30 characters';
  }
  if (!isEmail(email)) return 'A valid email address is required';
  return null;
};

exports.validatePasswordChange = (req) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!hasText(currentPassword) || !hasText(newPassword)) {
    return 'Current and new passwords are required';
  }
  const newPasswordBytes = Buffer.byteLength(newPassword, 'utf8');
  if (newPasswordBytes < 8 || newPasswordBytes > 72) {
    return 'New password must be between 8 and 72 UTF-8 bytes';
  }
  return null;
};
