const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app');

test('all admin API route groups require a bearer session before exposing data', async (t) => {
  const server = await new Promise((resolve) => {
    const activeServer = app.listen(0, () => resolve(activeServer));
  });
  t.after(() => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const paths = [
    '/api/admin/overview',
    '/api/admin/analytics',
    '/api/admin/users',
    '/api/admin/activity',
  ];
  for (const path of paths) {
    const response = await fetch(`${baseUrl}${path}`);
    assert.equal(response.status, 401, `${path} must reject unauthenticated requests`);
  }
});
