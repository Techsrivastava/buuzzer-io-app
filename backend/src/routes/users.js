const express = require('express');
const bcrypt = require('bcryptjs');
const { authRequired, adminOnly } = require('../middleware/auth');
const User = require('../models/user');
const Interview = require('../models/interview');
const InterviewAnswer = require('../models/interviewAnswer');

const router = express.Router();

router.get('/', authRequired, adminOnly, async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: 1 });
    const payload = users.map(user => ({
      id: user._id,
      login_id: user.loginId,
      name: user.name,
      role: user.role,
      active: user.active,
      created_at: user.createdAt
    }));
    res.json(payload);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to list users' });
  }
});

router.put('/:id/password', authRequired, adminOnly, async (req, res) => {
  const userId = req.params.id;
  const { newPassword } = req.body;
  if (!newPassword) return res.status(400).json({ error: 'newPassword required' });

  try {
    const hash = await bcrypt.hash(newPassword, 10);
    await User.updateOne({ _id: userId }, { passwordHash: hash });
    res.json({ message: 'Password updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update password' });
  }
});

router.delete('/:id', authRequired, adminOnly, async (req, res) => {
  const userId = req.params.id;
  try {
    await User.deleteOne({ _id: userId });
    const interviews = await Interview.find({ userId });
    const interviewIds = interviews.map(i => i._id);
    if (interviewIds.length) {
      await InterviewAnswer.deleteMany({ interviewId: { $in: interviewIds } });
    }
    await Interview.deleteMany({ userId });
    res.json({ message: 'User deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

module.exports = router;
