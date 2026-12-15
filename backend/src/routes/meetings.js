const express = require('express');
const { authRequired, adminOnly, mentorOnly } = require('../middleware/auth');
const Meeting = require('../models/meeting');

const router = express.Router();

const KEY_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const generateMeetingKeyPart = (length = 6) => {
  let result = '';
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(Math.random() * KEY_CHARS.length);
    result += KEY_CHARS[idx];
  }
  return result;
};

async function generateUniqueMeetingKey() {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = `MT-${generateMeetingKeyPart(6)}`;
    const existing = await Meeting.findOne({ meetingKey: candidate });
    if (!existing) {
      return candidate;
    }
  }
  throw new Error('Failed to generate unique meeting key');
}

router.post('/', authRequired, mentorOnly, async (req, res) => {
  const { technology, studentName, scheduledAt } = req.body || {};
  if (!technology || !studentName || !scheduledAt) {
    return res.status(400).json({ error: 'technology, studentName, and scheduledAt are required' });
  }
  const scheduledDate = new Date(scheduledAt);
  if (Number.isNaN(scheduledDate.getTime())) {
    return res.status(400).json({ error: 'scheduledAt must be a valid date' });
  }

  try {
    const meetingKey = await generateUniqueMeetingKey();
    const meeting = await Meeting.create({
      mentorId: req.user.id,
      technology,
      studentName,
      scheduledAt: scheduledDate,
      meetingKey,
      status: 'PENDING',
    });
    return res.status(201).json(meeting);
  } catch (err) {
    console.error('Failed to create meeting', err);
    return res.status(500).json({ error: 'Failed to create meeting' });
  }
});

router.get('/mine', authRequired, mentorOnly, async (req, res) => {
  try {
    const meetings = await Meeting.find({ mentorId: req.user.id }).sort({ scheduledAt: 1 });
    res.json(meetings);
  } catch (err) {
    console.error('Failed to load meetings', err);
    res.status(500).json({ error: 'Failed to load mentor meetings' });
  }
});

router.post('/join', authRequired, async (req, res) => {
  const { meetingKey } = req.body || {};
  if (!meetingKey) {
    return res.status(400).json({ error: 'meetingKey is required' });
  }
  try {
    const meeting = await Meeting.findOne({ meetingKey: meetingKey.trim().toUpperCase() });
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    if (meeting.status === 'COMPLETED') {
      return res.status(400).json({ error: 'Meeting already completed' });
    }
    if (meeting.status === 'REJECTED') {
      return res.status(400).json({ error: 'Meeting was rejected' });
    }
    return res.json(meeting);
  } catch (err) {
    console.error('Failed to join meeting', err);
    return res.status(500).json({ error: 'Failed to join meeting' });
  }
});

router.post('/:id/status', authRequired, mentorOnly, async (req, res) => {
  const { status } = req.body || {};
  const validStatuses = ['IN_PROGRESS', 'COMPLETED'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    if (meeting.mentorId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Not authorized for this meeting' });
    }
    if (meeting.status === 'COMPLETED') {
      return res.status(400).json({ error: 'Meeting already completed' });
    }
    if (meeting.status === 'PENDING') {
      return res.status(400).json({ error: 'Meeting pending admin approval' });
    }
    if (meeting.status === 'REJECTED') {
      return res.status(400).json({ error: 'Meeting was rejected' });
    }
    meeting.status = status;
    await meeting.save();
    res.json(meeting);
  } catch (err) {
    console.error('Failed to update status', err);
    res.status(500).json({ error: 'Failed to update meeting status' });
  }
});

router.put('/:id', authRequired, mentorOnly, async (req, res) => {
  const { scheduledAt, technology, studentName } = req.body || {};
  if (!scheduledAt && !technology && !studentName) {
    return res.status(400).json({
      error: 'Provide at least one of scheduledAt, technology, or studentName',
    });
  }

  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    if (meeting.mentorId.toString() !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Not authorized for this meeting' });
    }
    if (meeting.status !== 'PENDING') {
      return res.status(400).json({
        error: 'Meeting details can only be changed while the request is pending approval',
      });
    }

    if (scheduledAt) {
      const scheduledDate = new Date(scheduledAt);
      if (Number.isNaN(scheduledDate.getTime())) {
        return res.status(400).json({ error: 'scheduledAt must be a valid date' });
      }
      meeting.scheduledAt = scheduledDate;
    }
    if (technology && technology.trim()) {
      meeting.technology = technology.trim();
    }
    if (studentName && studentName.trim()) {
      meeting.studentName = studentName.trim();
    }
    await meeting.save();
    res.json(meeting);
  } catch (err) {
    console.error('Failed to reschedule meeting', err);
    res.status(500).json({ error: 'Failed to update meeting' });
  }
});

router.get('/admin', authRequired, adminOnly, async (req, res) => {
  try {
    const meetings = await Meeting.find().sort({ scheduledAt: -1 });
    res.json(meetings);
  } catch (err) {
    console.error('Failed to load meetings for admin', err);
    res.status(500).json({ error: 'Failed to load meetings' });
  }
});

router.get('/pending', authRequired, adminOnly, async (req, res) => {
  try {
    const meetings = await Meeting.find({ status: 'PENDING' }).sort({ scheduledAt: 1 });
    res.json(meetings);
  } catch (err) {
    console.error('Failed to load pending meetings', err);
    res.status(500).json({ error: 'Failed to load pending meetings' });
  }
});

router.put('/:id/admin', authRequired, adminOnly, async (req, res) => {
  const { status, scheduledAt } = req.body || {};
  if (status && !['APPROVED', 'REJECTED'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }

    if (meeting.status === 'APPROVED' && scheduledAt) {
      return res.status(400).json({
        error: 'Cannot change time after admin approval',
      });
    }
    if (meeting.status === 'APPROVED' && status && status !== 'APPROVED') {
      return res.status(400).json({
        error: 'Cannot change approval status after approval',
      });
    }

    if (status) {
      meeting.status = status;
    }
    if (scheduledAt) {
      const scheduledDate = new Date(scheduledAt);
      if (Number.isNaN(scheduledDate.getTime())) {
        return res.status(400).json({ error: 'scheduledAt must be a valid date' });
      }
      meeting.scheduledAt = scheduledDate;
    }

    await meeting.save();
    res.json(meeting);
  } catch (err) {
    console.error('Failed to update meeting by admin', err);
    res.status(500).json({ error: 'Failed to update meeting' });
  }
});

router.delete('/:id', authRequired, adminOnly, async (req, res) => {
  try {
    const meeting = await Meeting.findByIdAndDelete(req.params.id);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    res.json({ message: 'Meeting deleted' });
  } catch (err) {
    console.error('Failed to delete meeting', err);
    res.status(500).json({ error: 'Failed to delete meeting' });
  }
});

router.get('/:id/transcript', authRequired, async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    res.json({ transcript: meeting.transcript || '' });
  } catch (err) {
    console.error('Failed to fetch transcript', err);
    res.status(500).json({ error: 'Failed to fetch transcript' });
  }
});

router.get('/:id', authRequired, async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    res.json(meeting);
  } catch (err) {
    console.error('Failed to fetch meeting', err);
    res.status(500).json({ error: 'Failed to fetch meeting' });
  }
});

module.exports = router;
