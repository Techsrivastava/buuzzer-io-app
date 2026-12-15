const express = require('express');
const { authRequired } = require('../middleware/auth');
const { transcribeAudio } = require('../services/deepgram');

const router = express.Router();

router.post('/', authRequired, require('express').raw({ type: 'audio/*', limit: '25mb' }), async (req, res) => {
  try {
    const result = await transcribeAudio(req.body);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Transcription failed', detail: err.message });
  }
});

module.exports = router;