require('dotenv').config();

const express = require('express');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');

const pool = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const lobbyRoutes = require('./routes/lobbyRoutes');
const arenaRoutes = require('./routes/arenaRoutes');
const deckRoutes = require('./routes/deckRoutes');
const leaderboardRoutes = require('./routes/leaderboardRoutes');
const playerRoutes = require('./routes/playerRoutes');
const chestRoutes = require('./routes/chestRoutes');
const avatarRoutes = require('./routes/avatarRoutes');
const shopRoutes = require('./routes/shopRoutes');
const watchRoutes = require('./routes/watchRoutes');
const { initGameSockets } = require('./sockets/gameSocket');

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && !process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET must be set in production.');
  process.exit(1);
}

const app = express();
if (isProduction) {
  app.set('trust proxy', 1);
}
const server = http.createServer(app);
const io = new Server(server);

// Body parsers for form and JSON data
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// Session middleware
const sessionMiddleware = session({
  store: new PgSession({
    pool,
    tableName: 'session',
    createTableIfMissing: false,
  }),
  secret: process.env.SESSION_SECRET || 'default_secret',
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    maxAge: 30 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
  },
});
app.use(sessionMiddleware);
io.engine.use(sessionMiddleware);

// Mount auth routes
app.use('/', authRoutes);

// Mount lobby routes
app.use('/lobby', lobbyRoutes);

// Mount arena routes
app.use('/arena', arenaRoutes);

// Mount deck routes
app.use('/deck', deckRoutes);

// Mount leaderboard routes
app.use('/leaderboard', leaderboardRoutes);

// Mount player profile routes
app.use('/player', playerRoutes);

// Mount chest routes
app.use('/chests', chestRoutes);

// Mount avatar routes
app.use('/avatar', avatarRoutes);

// Mount shop routes
app.use('/shop', shopRoutes);

// Mount live spectate routes
app.use('/watch', watchRoutes);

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
