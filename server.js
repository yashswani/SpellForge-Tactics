require('dotenv').config();

const express = require('express');
const session = require('express-session');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');

const authRoutes = require('./routes/authRoutes');
const lobbyRoutes = require('./routes/lobbyRoutes');
const arenaRoutes = require('./routes/arenaRoutes');
const leaderboardRoutes = require('./routes/leaderboardRoutes');
const { initGameSockets } = require('./sockets/gameSocket');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Body parser for form data
app.use(express.urlencoded({ extended: true }));

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// Session middleware
const sessionMiddleware = session({
  secret: process.env.SESSION_SECRET || 'default_secret',
  resave: false,
  saveUninitialized: false,
});
app.use(sessionMiddleware);
io.engine.use(sessionMiddleware);

// Mount auth routes
app.use('/', authRoutes);

// Mount lobby routes
app.use('/lobby', lobbyRoutes);

// Mount arena routes
app.use('/arena', arenaRoutes);

// Mount leaderboard routes
app.use('/leaderboard', leaderboardRoutes);

// Initialize Game Sockets
initGameSockets(io);

// Splash / root route – redirects based on login state
app.get('/', (req, res) => {
  const redirectTo = req.session && req.session.userId ? '/lobby' : '/login';
  res.render('splash', { redirectTo });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
