const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

const createToken = (userId) => jwt.sign(
  { userId },
  process.env.JWT_SECRET,
  { expiresIn: '7d' },
);

exports.register = async ({ username, email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedUsername = username.trim();

  try {
    const existingUser = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
    });
    if (existingUser) {
      throw new AppError('Username or email already in use', 400);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const user = await User.create({
      username: normalizedUsername,
      email: normalizedEmail,
      password: hashedPassword,
    });

    return {
      token: createToken(user._id),
      username: user.username,
      role: user.role || 'USER',
      status: user.status || 'ACTIVE',
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error.code === 11000) {
      throw new AppError('Username or email already in use', 400);
    }
    throw new AppError('Server registration error', 500);
  }
};

exports.login = async ({ email, password }) => {
  try {
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new AppError('Invalid credentials', 400);
    }
    if (user.status === 'SUSPENDED') {
      throw new AppError('This account is suspended. Contact support if you believe this is a mistake.', 403, 'ACCOUNT_SUSPENDED');
    }

    return {
      token: createToken(user._id),
      username: user.username,
      role: user.role || 'USER',
      status: user.status || 'ACTIVE',
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Server login error', 500);
  }
};

exports.getProfile = async (userId) => {
  try {
    const user = await User.findById(userId).select('-password');
    if (!user) {
      throw new AppError('User account not found', 404);
    }
    if (user.status === 'SUSPENDED') {
      throw new AppError('This account is suspended. Contact support if you believe this is a mistake.', 403, 'ACCOUNT_SUSPENDED');
    }
    if (!user.role) user.role = 'USER';
    return user;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Server error retrieving profile', 500);
  }
};

exports.updateProfile = async (userId, { username, email }) => {
  const normalizedUsername = username.trim();
  const normalizedEmail = email.trim().toLowerCase();

  try {
    const existingUser = await User.findOne({
      _id: { $ne: userId },
      $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
    });
    if (existingUser) {
      throw new AppError('Username or email already in use', 400);
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: { username: normalizedUsername, email: normalizedEmail } },
      { new: true, runValidators: true, select: '-password' },
    );
    if (!user) throw new AppError('User account not found', 404);
    if (!user.role) user.role = 'USER';
    return user;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error.code === 11000) throw new AppError('Username or email already in use', 400);
    throw new AppError('Unable to update profile', 500);
  }
};

exports.changePassword = async (userId, { currentPassword, newPassword }) => {
  try {
    const user = await User.findById(userId);
    if (!user) throw new AppError('User account not found', 404);
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      throw new AppError('Current password is incorrect', 400);
    }

    const salt = await bcrypt.genSalt(12);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();
    return { updated: true };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Unable to update password', 500);
  }
};
