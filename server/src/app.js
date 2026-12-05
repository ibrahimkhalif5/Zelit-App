const express = require('express');
const cors = require('cors');
const fs = require('node:fs');
const path = require('node:path');
const musicRoutes = require('./routes/music');
const authRoutes = require('./routes/auth');
const playlistRoutes = require('./routes/playlists.routes');
const libraryRoutes = require('./routes/library');
const adminRoutes = require('./routes/admin');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/music', musicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/playlists', playlistRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/admin', adminRoutes);

app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

const clientBuildPath = path.resolve(__dirname, '../../client/dist');
const clientIndexPath = path.join(clientBuildPath, 'index.html');

if (fs.existsSync(clientIndexPath)) {
  app.use(express.static(clientBuildPath));
  app.get('/{*path}', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    return res.sendFile(clientIndexPath);
  });
} else {
  app.get('/', (req, res) => {
    res.send('Music App Backend Server is Running!');
  });
}

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use(errorHandler);

module.exports = app;
