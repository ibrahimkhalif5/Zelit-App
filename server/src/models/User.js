// Keeps track of the user's playlist.

const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['ADMIN', 'USER'], default: 'USER', required: true },
  status: { type: String, enum: ['ACTIVE', 'SUSPENDED'], default: 'ACTIVE', required: true },
  suspendedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
});

UserSchema.index({ status: 1, createdAt: -1 });
UserSchema.index({ role: 1, status: 1 });

module.exports = mongoose.model('User', UserSchema);
