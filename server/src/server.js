require('dotenv').config();
const app = require('./app');
const { connectDatabase } = require('./config/database');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDatabase(process.env.MONGO_URI);

  return app.listen(PORT, () => {
    console.log(`Server operating cleanly on port ${PORT}`);
  });
};

if (require.main === module) {
  startServer().catch((error) => {
    console.error('Unable to start server:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { startServer };
