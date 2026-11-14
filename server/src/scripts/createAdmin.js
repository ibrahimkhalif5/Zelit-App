require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');

const createOrPromoteAdmin = async () => {
  const { MONGO_URI, ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!MONGO_URI || !ADMIN_USERNAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('MONGO_URI, ADMIN_USERNAME, ADMIN_EMAIL and ADMIN_PASSWORD are required');
  }
  const passwordBytes = Buffer.byteLength(ADMIN_PASSWORD, 'utf8');
  if (passwordBytes < 12 || passwordBytes > 72) {
    throw new Error('ADMIN_PASSWORD must contain 12–72 UTF-8 bytes');
  }

  await mongoose.connect(MONGO_URI);
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const username = ADMIN_USERNAME.trim();
  const existingUser = await User.findOne({ $or: [{ email }, { username }] });

  if (existingUser) {
    if (existingUser.email !== email) {
      throw new Error('ADMIN_USERNAME is already associated with a different email address');
    }
    existingUser.role = 'ADMIN';
    existingUser.status = 'ACTIVE';
    existingUser.suspendedAt = null;
    await existingUser.save();
  } else {
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await User.create({ username, email, password: passwordHash, role: 'ADMIN', status: 'ACTIVE' });
  }

  console.log('Administrator account is ready. No password was printed.');
};

if (require.main === module) {
  createOrPromoteAdmin()
    .catch((error) => {
      console.error('Unable to prepare administrator account:', error.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { createOrPromoteAdmin };
