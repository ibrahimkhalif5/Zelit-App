const mongoose = require('mongoose');

exports.connectDatabase = async (mongoUri) => {
  if (!mongoUri) {
    throw new Error('MONGO_URI is required to start the server');
  }

  await mongoose.connect(mongoUri);
  console.log('MongoDB connected successfully');
};
