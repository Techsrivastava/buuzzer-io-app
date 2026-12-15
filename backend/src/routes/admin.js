const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { authRequired, adminOnly } = require('../middleware/auth');
const AdminSettings = require('../models/adminSettings');
const ContactSubmission = require('../models/contactSubmission');
const FormApiKey = require('../models/formApiKey');
const User = require('../models/user');

const router = express.Router();
const ADMIN_RESET_KEY = process.env.ADMIN_RESET_KEY ?? '0000000';

router.post('/reset-credentials', async (req, res) => {
  const { loginId, password, name, resetKey } = req.body || {};
  if (!loginId || !password) {
    return res.status(400).json({ error: 'loginId and password are required' });
  }
  if (resetKey !== ADMIN_RESET_KEY) {
    return res.status(401).json({ error: 'Invalid reset key' });
  }

  try {
    const hash = await bcrypt.hash(password, 10);
    let admin = await User.findOne({ role: 'admin' });
    if (!admin) {
      admin = await User.create({
        loginId,
        name: name || 'System Admin',
        passwordHash: hash,
        role: 'admin',
        active: true
      });
    } else {
      admin.loginId = loginId;
      admin.passwordHash = hash;
      if (name && name.trim()) admin.name = name.trim();
      admin.active = true;
      await admin.save();
    }

    res.json({ message: 'Admin credentials updated' });
  } catch (err) {
    console.error('Failed to reset admin credentials', err);
    res.status(500).json({ error: 'Failed to reset admin credentials' });
  }
});

router.get('/settings', authRequired, adminOnly, async (req, res) => {
  try {
    const settings = await AdminSettings.getConfig();
    const maskKey = (key) => {
      if (!key) return null;
      const visible = 4;
      const prefix = key.slice(0, visible);
      const suffix = key.slice(-visible);
      return `${prefix}••••${suffix}`;
    };
    const length = (value) => (value ? value.length : 0);
    res.json({
      default_provider: settings.defaultProvider,
      has_openai_key: Boolean(settings.openaiApiKey),
      has_gemini_key: Boolean(settings.geminiApiKey),
      has_deepseek_key: Boolean(settings.deepseekApiKey),
      has_deepgram_key: Boolean(settings.deepgramApiKey),
      openai_key_masked: maskKey(settings.openaiApiKey),
      gemini_key_masked: maskKey(settings.geminiApiKey),
      deepseek_key_masked: maskKey(settings.deepseekApiKey),
      deepgram_key_masked: maskKey(settings.deepgramApiKey),
      openai_key_length: length(settings.openaiApiKey),
      gemini_key_length: length(settings.geminiApiKey),
      deepseek_key_length: length(settings.deepseekApiKey),
      deepgram_key_length: length(settings.deepgramApiKey),
      support_phone: settings.supportPhone || null
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

router.put('/settings', authRequired, adminOnly, async (req, res) => {
  const {
    defaultProvider,
    openaiApiKey,
    geminiApiKey,
    deepseekApiKey,
    deepgramApiKey,
    supportPhone
  } = req.body;
  const isMaskedKey = (value) =>
    typeof value === 'string' && value.includes('Г?Ы');

  try {
    const settings = await AdminSettings.getConfig();
    if (defaultProvider !== undefined) settings.defaultProvider = defaultProvider;
    if (openaiApiKey !== undefined && !isMaskedKey(openaiApiKey)) {
      settings.openaiApiKey = openaiApiKey;
    }
    if (geminiApiKey !== undefined && !isMaskedKey(geminiApiKey)) {
      settings.geminiApiKey = geminiApiKey;
    }
    if (deepseekApiKey !== undefined && !isMaskedKey(deepseekApiKey)) {
      settings.deepseekApiKey = deepseekApiKey;
    }
    if (deepgramApiKey !== undefined && !isMaskedKey(deepgramApiKey)) {
      settings.deepgramApiKey = deepgramApiKey;
    }
    if (supportPhone !== undefined) {
      settings.supportPhone = supportPhone ? supportPhone.toString().trim() : supportPhone;
    }
    await settings.save();

    res.json({ default_provider: settings.defaultProvider });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

router.get('/contact-submissions', authRequired, adminOnly, async (req, res) => {
  try {
    const entries = await ContactSubmission.find().sort({ createdAt: -1 });
    res.json(entries.map((entry) => ({
      id: entry._id,
      name: entry.name,
      email: entry.email,
      subject: entry.subject,
      message: entry.message,
      created_at: entry.createdAt,
    })));
  } catch (err) {
    console.error('Failed to fetch contact submissions', err);
    res.status(500).json({ error: 'Failed to load contact submissions' });
  }
});

router.delete('/contact-submissions/:id', authRequired, adminOnly, async (req, res) => {
  try {
    const deleted = await ContactSubmission.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Submission not found' });
    }
    res.json({ message: 'Submission deleted' });
  } catch (err) {
    console.error('Failed to delete contact submission', err);
    res.status(500).json({ error: 'Failed to delete contact submission' });
  }
});

router.post('/form-keys', authRequired, adminOnly, async (req, res) => {
  const { description } = req.body;
  const key = crypto.randomBytes(24).toString('hex');

  try {
    const formKey = await FormApiKey.create({
      key,
      description: description || undefined
    });
    res.status(201).json({
      id: formKey._id,
      key: formKey.key,
      description: formKey.description,
      active: formKey.active,
      created_at: formKey.createdAt
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create form key' });
  }
});

module.exports = router;
