export const readStoredToken = (storage) => storage.getItem('token');

export const readStoredUser = (storage) => {
  if (!storage.getItem('token')) return null;
  const username = storage.getItem('username');
  if (!username) return null;
  return { username, role: storage.getItem('role') || 'USER' };
};

export const writeAuthSession = (storage, { token, username, role = 'USER' }) => {
  storage.setItem('token', token);
  storage.setItem('username', username);
  storage.setItem('role', role);
};

export const clearAuthSession = (storage) => {
  storage.removeItem('token');
  storage.removeItem('username');
  storage.removeItem('role');
};
