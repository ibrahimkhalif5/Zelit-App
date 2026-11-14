const mongoose = require('mongoose');
const User = require('../models/User');
const Playlist = require('../models/Playlist');
const Favourite = require('../models/Favourite');
const ListeningHistory = require('../models/ListeningHistory');
const AdminActivity = require('../models/AdminActivity');
const AppError = require('../utils/AppError');
const { getDateMatch, getRangeWindow } = require('../utils/adminRanges');

const safeUserFields = 'username email role status suspendedAt createdAt';
const getObjectId = (id) => new mongoose.Types.ObjectId(id);
const getPageOptions = (query) => ({
  page: Number(query.page || 1),
  limit: Number(query.limit || 20),
});

const getTrend = async (Model, dateField, window) => {
  const match = getDateMatch(dateField, window);
  const rows = await Model.aggregate([
    ...(Object.keys(match).length ? [{ $match: match }] : []),
    { $group: { _id: { $dateToString: { format: window.bucketFormat, date: `$${dateField}`, timezone: 'UTC' } }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((row) => ({ date: row._id, count: row.count }));
};

const getTopPlayed = (match) => ListeningHistory.aggregate([
  ...(Object.keys(match).length ? [{ $match: match }] : []),
  { $group: {
    _id: '$spotifyId',
    title: { $first: '$title' },
    artist: { $first: '$artist' },
    artwork: { $first: '$artwork' },
    listeningEvents: { $sum: 1 },
    listeners: { $addToSet: '$userId' },
  } },
  { $project: { _id: 0, spotifyId: '$_id', title: 1, artist: 1, artwork: 1, listeningEvents: 1, uniqueListeners: { $size: '$listeners' } } },
  { $sort: { listeningEvents: -1, title: 1 } },
  { $limit: 10 },
]);

const getMostActiveUsers = (match) => ListeningHistory.aggregate([
  ...(Object.keys(match).length ? [{ $match: match }] : []),
  { $group: { _id: '$userId', listeningEvents: { $sum: 1 }, lastActive: { $max: '$playedAt' } } },
  { $sort: { listeningEvents: -1 } },
  { $limit: 10 },
  { $lookup: { from: User.collection.name, localField: '_id', foreignField: '_id', as: 'user' } },
  { $unwind: '$user' },
  { $project: { _id: 0, userId: '$_id', username: '$user.username', status: { $ifNull: ['$user.status', 'ACTIVE'] }, listeningEvents: 1, lastActive: 1 } },
]);

exports.getOverview = async (range = '30d') => {
  const window = getRangeWindow(range);
  const listeningMatch = getDateMatch('playedAt', window);
  const favouriteMatch = getDateMatch('addedAt', window);
  const playlistMatch = getDateMatch('createdAt', window);
  const registrationMatch = getDateMatch('createdAt', window);
  const [
    totalUsers,
    suspendedUsers,
    totalPlaylists,
    totalFavourites,
    totalListeningEvents,
    newRegistrations,
    periodPlaylists,
    periodFavourites,
    periodListeningEvents,
    mostPlayedSongs,
    mostFavouritedSongs,
    mostActiveUsers,
    listeningTrend,
    registrationTrend,
    playlistTrend,
    recentUsers,
    recentActivity,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ status: 'SUSPENDED' }),
    Playlist.countDocuments(),
    Favourite.countDocuments(),
    ListeningHistory.countDocuments(),
    User.countDocuments(registrationMatch),
    Playlist.countDocuments(playlistMatch),
    Favourite.countDocuments(favouriteMatch),
    ListeningHistory.countDocuments(listeningMatch),
    getTopPlayed(listeningMatch),
    Favourite.aggregate([
      ...(Object.keys(favouriteMatch).length ? [{ $match: favouriteMatch }] : []),
      { $group: { _id: '$spotifyId', title: { $first: '$title' }, artist: { $first: '$artist' }, artwork: { $first: '$artwork' }, favouriteCount: { $sum: 1 } } },
      { $sort: { favouriteCount: -1, title: 1 } },
      { $limit: 10 },
      { $project: { _id: 0, spotifyId: '$_id', title: 1, artist: 1, artwork: 1, favouriteCount: 1 } },
    ]),
    getMostActiveUsers(listeningMatch),
    getTrend(ListeningHistory, 'playedAt', window),
    getTrend(User, 'createdAt', window),
    getTrend(Playlist, 'createdAt', window),
    User.find().select(safeUserFields).sort({ createdAt: -1 }).limit(8).lean(),
    AdminActivity.find().sort({ createdAt: -1 }).limit(8).populate('adminUserId', 'username').lean(),
  ]);

  return {
    range,
    generatedAt: new Date(),
    totals: {
      registeredUsers: totalUsers,
      activeUsers: Math.max(0, totalUsers - suspendedUsers),
      suspendedUsers,
      playlists: totalPlaylists,
      favouriteTracksSaved: totalFavourites,
      listeningEvents: totalListeningEvents,
    },
    period: { newRegistrations, playlistCreations: periodPlaylists, favouriteAdds: periodFavourites, listeningEvents: periodListeningEvents },
    charts: { listeningActivity: listeningTrend, registrations: registrationTrend, playlistCreations: playlistTrend },
    mostPlayedSongs,
    mostFavouritedSongs,
    mostActiveUsers,
    recentUsers: recentUsers.map((user) => ({ ...user, status: user.status || 'ACTIVE' })),
    recentActivity,
  };
};

exports.getAnalytics = async (range = '30d') => {
  const window = getRangeWindow(range);
  const listeningMatch = getDateMatch('playedAt', window);
  const favouriteMatch = getDateMatch('addedAt', window);
  const [mostPlayedSongs, mostActiveUsers, listeningActivity, registrations, playlistCreations, popularArtists, mostFavouritedSongs] = await Promise.all([
    getTopPlayed(listeningMatch),
    getMostActiveUsers(listeningMatch),
    getTrend(ListeningHistory, 'playedAt', window),
    getTrend(User, 'createdAt', window),
    getTrend(Playlist, 'createdAt', window),
    ListeningHistory.aggregate([
      ...(Object.keys(listeningMatch).length ? [{ $match: listeningMatch }] : []),
      { $group: { _id: '$artist', listeningEvents: { $sum: 1 }, listeners: { $addToSet: '$userId' } } },
      { $project: { _id: 0, artist: '$_id', listeningEvents: 1, uniqueListeners: { $size: '$listeners' } } },
      { $sort: { listeningEvents: -1, artist: 1 } },
      { $limit: 10 },
    ]),
    Favourite.aggregate([
      ...(Object.keys(favouriteMatch).length ? [{ $match: favouriteMatch }] : []),
      { $group: { _id: '$spotifyId', title: { $first: '$title' }, artist: { $first: '$artist' }, favouriteCount: { $sum: 1 } } },
      { $sort: { favouriteCount: -1, title: 1 } },
      { $limit: 10 },
      { $project: { _id: 0, spotifyId: '$_id', title: 1, artist: 1, favouriteCount: 1 } },
    ]),
  ]);
  return { range, listeningActivity, registrations, playlistCreations, mostPlayedSongs, mostActiveUsers, popularArtists, mostFavouritedSongs };
};

exports.getUsers = async (query) => {
  const { page, limit } = getPageOptions(query);
  const filter = {};
  if (query.status === 'ACTIVE') filter.$or = [{ status: 'ACTIVE' }, { status: { $exists: false } }];
  if (query.status === 'SUSPENDED') filter.status = 'SUSPENDED';
  const term = query.search?.trim();
  if (term) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const searchFilter = { $or: [
      { username: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ] };
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, searchFilter];
      delete filter.$or;
    } else {
      filter.$or = searchFilter.$or;
    }
  }
  const [items, total] = await Promise.all([
    User.find(filter).select(safeUserFields).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  const ids = items.map((item) => item._id);
  const [playlistCounts, favouriteCounts, listeningCounts] = await Promise.all([
    Playlist.aggregate([{ $match: { userId: { $in: ids } } }, { $group: { _id: '$userId', count: { $sum: 1 } } }]),
    Favourite.aggregate([{ $match: { userId: { $in: ids } } }, { $group: { _id: '$userId', count: { $sum: 1 } } }]),
    ListeningHistory.aggregate([{ $match: { userId: { $in: ids } } }, { $group: { _id: '$userId', count: { $sum: 1 }, lastActive: { $max: '$playedAt' } } }]),
  ]);
  const toMap = (rows) => new Map(rows.map((row) => [String(row._id), row]));
  const playlists = toMap(playlistCounts);
  const favourites = toMap(favouriteCounts);
  const listening = toMap(listeningCounts);
  return {
    items: items.map((item) => {
      const key = String(item._id);
      return {
        ...item,
        status: item.status || 'ACTIVE',
        id: key,
        playlistCount: playlists.get(key)?.count || 0,
        favouriteCount: favourites.get(key)?.count || 0,
        listeningEvents: listening.get(key)?.count || 0,
        lastActive: listening.get(key)?.lastActive || null,
      };
    }),
    page, limit, total, pageCount: Math.ceil(total / limit),
  };
};

exports.getUserDetails = async (userId) => {
  const user = await User.findById(userId).select(safeUserFields).lean();
  if (!user) throw new AppError('User not found', 404, 'ADMIN_USER_NOT_FOUND');
  const [playlistCount, favouriteCount, listeningEvents, lastActive, playlists, favourites, recentlyPlayed] = await Promise.all([
    Playlist.countDocuments({ userId }),
    Favourite.countDocuments({ userId }),
    ListeningHistory.countDocuments({ userId }),
    ListeningHistory.findOne({ userId }).sort({ playedAt: -1 }).select('playedAt').lean(),
    Playlist.find({ userId }).select('name tracks createdAt').sort({ createdAt: -1 }).limit(20).lean(),
    Favourite.find({ userId }).select('spotifyId title artist artwork addedAt trackId').sort({ addedAt: -1 }).limit(20).lean(),
    ListeningHistory.find({ userId }).select('spotifyId title artist artwork playedAt trackId').sort({ playedAt: -1 }).limit(20).lean(),
  ]);
  return {
    user: { ...user, status: user.status || 'ACTIVE', id: String(user._id), _id: undefined },
    summary: { playlistCount, favouriteCount, listeningEvents, lastActive: lastActive?.playedAt || null },
    playlists: playlists.map(({ _id, name, tracks, createdAt }) => ({ id: String(_id), name, trackCount: tracks.length, createdAt })),
    favourites,
    recentlyPlayed,
  };
};

exports.getUserFavourites = async (userId, query) => {
  const { page, limit } = getPageOptions(query);
  const filter = { userId };
  const [items, total] = await Promise.all([
    Favourite.find(filter).select('-__v').sort({ addedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Favourite.countDocuments(filter),
  ]);
  return { items, page, limit, total, pageCount: Math.ceil(total / limit) };
};

exports.getUserPlaylists = async (userId, query) => {
  const { page, limit } = getPageOptions(query);
  const filter = { userId };
  const [items, total] = await Promise.all([
    Playlist.find(filter).select('name tracks createdAt').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Playlist.countDocuments(filter),
  ]);
  return { items: items.map((item) => ({ id: String(item._id), name: item.name, createdAt: item.createdAt, tracks: item.tracks })), page, limit, total, pageCount: Math.ceil(total / limit) };
};

exports.updateUserStatus = async (admin, userId, status) => {
  if (String(admin.id) === String(userId) && status === 'SUSPENDED') {
    throw new AppError('You cannot suspend your own administrator account.', 400, 'ADMIN_SELF_ACTION_BLOCKED');
  }
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404, 'ADMIN_USER_NOT_FOUND');
  if ((user.status || 'ACTIVE') === status) return { user: { _id: user._id, username: user.username, email: user.email, role: user.role, status: user.status || 'ACTIVE' }, changed: false };
  if (user.role === 'ADMIN' && user.status !== 'SUSPENDED' && status === 'SUSPENDED') {
    const activeAdmins = await User.countDocuments({ role: 'ADMIN', status: { $ne: 'SUSPENDED' } });
    if (activeAdmins <= 1) throw new AppError('The last active administrator cannot be suspended.', 409, 'LAST_ADMIN_PROTECTED');
  }
  user.status = status;
  user.suspendedAt = status === 'SUSPENDED' ? new Date() : null;
  await user.save();
  await AdminActivity.create({
    adminUserId: admin.id,
    adminUsername: admin.username,
    action: status === 'SUSPENDED' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
    affectedUserId: user._id,
    affectedUsername: user.username,
    metadata: { role: user.role },
  });
  return { user: { _id: user._id, username: user.username, email: user.email, role: user.role, status: user.status, suspendedAt: user.suspendedAt }, changed: true };
};

exports.deleteUser = async (admin, userId) => {
  if (String(admin.id) === String(userId)) {
    throw new AppError('You cannot delete your own administrator account.', 400, 'ADMIN_SELF_ACTION_BLOCKED');
  }
  const user = await User.findById(userId).select('username role status');
  if (!user) throw new AppError('User not found', 404, 'ADMIN_USER_NOT_FOUND');
  if (user.role === 'ADMIN' && user.status !== 'SUSPENDED') {
    const activeAdmins = await User.countDocuments({ role: 'ADMIN', status: { $ne: 'SUSPENDED' } });
    if (activeAdmins <= 1) throw new AppError('The last active administrator cannot be deleted.', 409, 'LAST_ADMIN_PROTECTED');
  }
  const affectedUserId = user._id;
  const affectedUsername = user.username;
  await Promise.all([
    Playlist.deleteMany({ userId: affectedUserId }),
    Favourite.deleteMany({ userId: affectedUserId }),
    ListeningHistory.deleteMany({ userId: affectedUserId }),
  ]);
  await User.deleteOne({ _id: affectedUserId });
  await AdminActivity.create({ adminUserId: admin.id, adminUsername: admin.username, action: 'USER_DELETED', affectedUserId, affectedUsername, metadata: { role: user.role } });
  return { deleted: true, userId: String(affectedUserId) };
};

exports.getActivity = async (query) => {
  const { page, limit } = getPageOptions(query);
  const [items, total] = await Promise.all([
    AdminActivity.find().populate('adminUserId', 'username').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AdminActivity.countDocuments(),
  ]);
  return { items, page, limit, total, pageCount: Math.ceil(total / limit) };
};
