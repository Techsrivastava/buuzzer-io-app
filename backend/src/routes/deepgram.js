const express = require('express');
const { authRequired } = require('../middleware/auth');
const AdminSettings = require('../models/adminSettings');

const router = express.Router();

router.get('/key', authRequired, async (req, res) => {
  try {
    const settings = await AdminSettings.getConfig();
    if (!settings.deepgramApiKey) {
      return res.status(404).json({ error: 'Deepgram API key not configured' });
    }
    res.json({ deepgramApiKey: settings.deepgramApiKey });
  } catch (err) {
    console.error('Failed to fetch Deepgram key', err);
    res.status(500).json({ error: 'Failed to fetch Deepgram key' });
  }
});

module.exports = router;
