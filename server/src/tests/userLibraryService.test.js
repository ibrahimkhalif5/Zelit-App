const test = require('node:test');
const assert = require('node:assert/strict');
const ListeningHistory = require('../models/ListeningHistory');
const userLibraryService = require('../services/userLibraryService');

test('clearing listening history scopes deletion to the requesting user', async () => {
  const originalDeleteMany = ListeningHistory.deleteMany;
  let filter;
  ListeningHistory.deleteMany = async (query) => {
    filter = query;
    return { deletedCount: 2 };
  };

  try {
    const userId = '507f1f77bcf86cd799439011';
    const result = await userLibraryService.clearListeningHistory(userId);
    assert.deepEqual(filter, { userId });
    assert.deepEqual(result, { cleared: 2 });
  } finally {
    ListeningHistory.deleteMany = originalDeleteMany;
  }
});
