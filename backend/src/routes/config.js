const express = require('express');
const { authRequired } = require('../middleware/auth');
const AdminSettings = require('../models/adminSettings');

const router = express.Router();

router.get('/provider', authRequired, async (req, res) => {
  try {
    const settings = await AdminSettings.getConfig();
    res.json({ defaultProvider: settings.defaultProvider });
  } catch (err) {
    console.error('Failed to fetch provider config', err);
    res.status(500).json({ error: 'Failed to fetch provider config' });
  }
});

router.get('/support-contact', async (req, res) => {
  try {
    const settings = await AdminSettings.getConfig();
    res.json({ supportPhone: settings.supportPhone || null });
  } catch (err) {
    console.error('Failed to fetch support contact', err);
    res.status(500).json({ error: 'Failed to fetch support contact' });
  }
});

module.exports = router;
