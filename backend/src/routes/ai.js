const express = require('express');
const { authRequired } = require('../middleware/auth');
const { callAI } = require('../services/aiProvider');

const router = express.Router();

router.post('/generate', authRequired, async (req, res) => {
  const { provider, messages } = req.body;
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'messages array required' });
  }
  try {
    const output = await callAI({ provider, messages });
    res.json({ output });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'AI generation failed', detail: err.message });
  }
});

module.exports = router;