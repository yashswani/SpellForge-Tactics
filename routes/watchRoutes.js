const express = require('express');
const authCheck = require('../middleware/authCheck');
const { isValidRoomId } = require('../game/spectate');
const { listSpectatableDuels } = require('../sockets/gameSocket');

const router = express.Router();

router.get('/', authCheck, (req, res) => {
  res.render('watch', {
    userId: req.session.userId,
    username: req.session.username,
    initialMatches: listSpectatableDuels()
  });
});

router.get('/:roomId', authCheck, (req, res) => {
  const roomId = req.params.roomId;
  if (!isValidRoomId(roomId)) {
    return res.status(404).render('watchMatch', {
      userId: req.session.userId,
      username: req.session.username,
      roomId: '',
      invalidRoom: true
    });
  }

  res.render('watchMatch', {
    userId: req.session.userId,
    username: req.session.username,
    roomId,
    invalidRoom: false
  });
});

module.exports = router;
