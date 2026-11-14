const app = require('../../../server/src/app');

const server = app.listen(5000, '127.0.0.1', () => {
  console.log('ZELIT API browser-test server listening on 127.0.0.1:5000');
});

const shutdown = () => server.close(() => process.exit(0));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
