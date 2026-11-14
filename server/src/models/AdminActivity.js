const mongoose = require('mongoose');

const AdminActivitySchema = new mongoose.Schema({
  adminUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  adminUsername: { type: String, required: true, maxlength: 30 },
  action: { type: String, enum: ['USER_SUSPENDED', 'USER_REACTIVATED', 'USER_DELETED'], required: true },
  affectedUserId: { type: mongoose.Schema.Types.ObjectId, default: null },
  affectedUsername: { type: String, required: true, maxlength: 30 },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now, immutable: true },
});

AdminActivitySchema.index({ createdAt: -1 });
AdminActivitySchema.index({ adminUserId: 1, createdAt: -1 });
AdminActivitySchema.index({ affectedUserId: 1, createdAt: -1 });

module.exports = mongoose.model('AdminActivity', AdminActivitySchema);
