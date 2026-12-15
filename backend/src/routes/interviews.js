const express = require('express');
const { authRequired } = require('../middleware/auth');
const { callAI } = require('../services/aiProvider');
const Interview = require('../models/interview');
const InterviewAnswer = require('../models/interviewAnswer');

const router = express.Router();

const toInterviewResponse = (interview, includeUserLogin = false) => {
  const userId =
    interview.userId && interview.userId._id ? interview.userId._id : interview.userId;
  const userIdString = userId && userId.toString ? userId.toString() : userId;
    const payload = {
      id: interview._id,
      user_id: userIdString,
      title: interview.title,
      job_description: interview.jobDescription,
      resume_text: interview.resumeText,
      scheduled_at: interview.scheduledAt,
      duration_minutes: interview.durationMinutes,
      session_seconds_used: interview.totalSessionSeconds,
      status: interview.status,
      created_at: interview.createdAt,
      updated_at: interview.updatedAt
    };
  if (includeUserLogin && interview.userId && interview.userId.loginId) {
    payload.user_login_id = interview.userId.loginId;
  }
  return payload;
};

const toAnswerResponse = answer => ({
  id: answer._id,
  interview_id: answer.interviewId,
  question: answer.question,
  answer_text: answer.answerText,
  ai_feedback: answer.aiFeedback,
  score: answer.score,
  created_at: answer.createdAt,
  updated_at: answer.updatedAt
});

router.get('/', authRequired, async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      const interviews = await Interview.find()
        .sort({ createdAt: -1 })
        .populate('userId', 'loginId');
      return res.json(interviews.map(i => toInterviewResponse(i, true)));
    }

    const interviews = await Interview.find({ userId: req.user.id }).sort({ createdAt: -1 });
    return res.json(interviews.map(i => toInterviewResponse(i)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch interviews' });
  }
});

router.get('/:id', authRequired, async (req, res) => {
  try {
    const interview = await Interview.findById(req.params.id).populate('userId', 'loginId');
    if (!interview) return res.status(404).json({ error: 'Not found' });

    if (req.user.role !== 'admin' && interview.userId?.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const answers = await InterviewAnswer.find({ interviewId: interview._id }).sort({
      createdAt: 1
    });

    res.json({
      ...toInterviewResponse(interview, req.user.role === 'admin'),
      answers: answers.map(toAnswerResponse)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch interview' });
  }
});

router.post('/', authRequired, async (req, res) => {
  if (req.user.role !== 'user') {
    return res.status(403).json({ error: 'Only users can create interviews' });
  }
  const { title, jobDescription, resumeText, scheduledAt, durationMinutes } = req.body;

  if (!title || !scheduledAt || !durationMinutes) {
    return res.status(400).json({ error: 'title, scheduledAt, durationMinutes required' });
  }

  const dt = new Date(scheduledAt);
  if (Number.isNaN(dt.getTime())) {
    return res.status(400).json({ error: 'Invalid scheduledAt', message: 'Invalid scheduledAt' });
  }

  try {
    const interview = await Interview.create({
      userId: req.user.id,
      title,
      jobDescription: jobDescription || undefined,
      resumeText: resumeText || undefined,
      scheduledAt: dt,
      durationMinutes,
      status: 'PENDING'
    });
    res.status(201).json(toInterviewResponse(interview));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create interview' });
  }
});

router.put('/:id', authRequired, async (req, res) => {
  const { title, jobDescription, resumeText, scheduledAt, durationMinutes, status } = req.body;
  let scheduledAtDate;
  if (scheduledAt) {
    scheduledAtDate = new Date(scheduledAt);
    if (Number.isNaN(scheduledAtDate.getTime())) {
      return res.status(400).json({ error: 'Invalid scheduledAt', message: 'Invalid scheduledAt' });
    }
  }

  try {
    const interview = await Interview.findById(req.params.id);
    if (!interview) return res.status(404).json({ error: 'Not found' });

    const isAdmin = req.user.role === 'admin';
    const isOwner = interview.userId.toString() === req.user.id;
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (isAdmin) {
      if (status) interview.status = status;
      if (title) interview.title = title;
      if (jobDescription !== undefined) interview.jobDescription = jobDescription;
      if (resumeText !== undefined) interview.resumeText = resumeText;
      if (scheduledAtDate) interview.scheduledAt = scheduledAtDate;
      if (durationMinutes) interview.durationMinutes = durationMinutes;
    } else {
      if (interview.status === 'APPROVED' && (scheduledAt || durationMinutes || status)) {
        return res.status(400).json({
          error: 'Cannot change time or status after approval'
        });
      }

      if (title) interview.title = title;
      if (jobDescription !== undefined) interview.jobDescription = jobDescription;
      if (resumeText !== undefined) interview.resumeText = resumeText;
      if (scheduledAtDate) interview.scheduledAt = scheduledAtDate;
      if (durationMinutes) interview.durationMinutes = durationMinutes;
    }

    await interview.save();
    const populated = await Interview.findById(interview._id).populate('userId', 'loginId');
    res.json(toInterviewResponse(populated, req.user.role === 'admin'));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update interview' });
  }
});

router.post('/:id/start', authRequired, async (req, res) => {
  try {
    const interview = await Interview.findById(req.params.id);
    if (!interview) return res.status(404).json({ error: 'Not found' });

    const durationSeconds = Math.max(0, (interview.durationMinutes || 0) * 60);
    const scheduledMs = interview.scheduledAt ? new Date(interview.scheduledAt).getTime() : null;
    const windowStart = scheduledMs !== null ? scheduledMs - 10 * 60 * 1000 : null;
    if (windowStart !== null && Date.now() < windowStart) {
      return res.status(400).json({ error: 'Can only start within 10 minutes of the scheduled time' });
    }

    if (req.user.role !== 'admin' && interview.userId.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (interview.status !== 'APPROVED') {
      return res.status(400).json({ error: 'Interview not approved yet' });
    }

    if (durationSeconds > 0 && interview.totalSessionSeconds >= durationSeconds) {
      return res.status(400).json({ error: 'Interview duration already spent' });
    }

    interview.status = 'IN_PROGRESS';
    await interview.save();

    const populated = await Interview.findById(interview._id).populate('userId', 'loginId');
    res.json(toInterviewResponse(populated, req.user.role === 'admin'));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to start interview' });
  }
});

router.post('/:id/session', authRequired, async (req, res) => {
  const { seconds } = req.body;
  if (typeof seconds !== 'number' || seconds <= 0) {
    return res.status(400).json({ error: 'seconds must be a positive number' });
  }

  try {
    const interview = await Interview.findById(req.params.id);
    if (!interview) return res.status(404).json({ error: 'Not found' });

    if (req.user.role !== 'admin' && interview.userId.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const durationSeconds = Math.max(0, (interview.durationMinutes || 0) * 60);
    const available =
      durationSeconds > 0 ? Math.max(0, durationSeconds - interview.totalSessionSeconds) : Infinity;
    const delta = Math.min(available, Math.floor(seconds));
    if (durationSeconds > 0 && delta <= 0) {
      return res.status(400).json({ error: 'Session duration already fulfilled' });
    }

    interview.totalSessionSeconds += delta;
    if (durationSeconds > 0 && interview.totalSessionSeconds >= durationSeconds) {
      interview.status = 'COMPLETED';
    }
    await interview.save();

    res.json({
      total_session_seconds: interview.totalSessionSeconds,
      status: interview.status
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to record session usage' });
  }
});

router.post('/:id/answers', authRequired, async (req, res) => {
  const { question, answerText, provider } = req.body;
  if (!question || !answerText) {
    return res.status(400).json({ error: 'question and answerText required' });
  }

  try {
    const interview = await Interview.findById(req.params.id);
    if (!interview) return res.status(404).json({ error: 'Not found' });

    if (req.user.role !== 'admin' && interview.userId.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (interview.status !== 'APPROVED' && interview.status !== 'IN_PROGRESS') {
      return res.status(400).json({ error: 'Interview not approved or active' });
    }

    const systemMsg = {
      role: 'system',
      content: 'You are an interview evaluator. Give constructive feedback and a score 0-10.'
    };
    const userMsg = {
      role: 'user',
      content: `Question: ${question}\nAnswer: ${answerText}`
    };

    const aiFeedback = await callAI({ provider, messages: [systemMsg, userMsg] });
    const answer = await InterviewAnswer.create({
      interviewId: interview._id,
      question,
      answerText,
      aiFeedback
    });

    res.status(201).json(toAnswerResponse(answer));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save answer' });
  }
});

router.delete('/:id', authRequired, async (req, res) => {
  try {
    const interview = await Interview.findById(req.params.id);
    if (!interview) return res.status(404).json({ error: 'Not found' });

    if (req.user.role !== 'admin' && interview.userId.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await InterviewAnswer.deleteMany({ interviewId: interview._id });
    await interview.deleteOne();
    res.json({ message: 'Interview deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete interview' });
  }
});

module.exports = router;
