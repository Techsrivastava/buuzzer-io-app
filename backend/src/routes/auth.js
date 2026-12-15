const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/user');
const { authRequired, adminOnly } = require('../middleware/auth');

const router = express.Router();

router.post('/login', async (req, res) => {
  const { loginId, password } = req.body;
  if (!loginId || !password) {
    return res.status(400).json({ error: 'loginId and password required' });
  }

  try {
    const user = await User.findOne({ loginId, active: true });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign(
      { id: user._id.toString(), role: user.role, loginId: user.loginId },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        loginId: user.loginId,
        name: user.name,
        role: user.role
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.get('/me', authRequired, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({
      id: user._id,
      loginId: user.loginId,
      name: user.name,
      role: user.role,
      active: user.active
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch current user' });
  }
});

router.post('/admin/create-user', authRequired, adminOnly, async (req, res) => {
  const { loginId, name, password, role } = req.body;
  if (!loginId || !name || !password) {
    return res.status(400).json({ error: 'loginId, name, password required' });
  }

  try {
    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({
      loginId,
      name,
      passwordHash: hash,
      role: role === 'mentor' ? 'mentor' : 'user'
    });
    res.status(201).json({
      id: user._id,
      login_id: user.loginId,
      name: user.name,
      role: user.role
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

module.exports = router;
