const mongoose = require('mongoose');

const meetingSchema = new mongoose.Schema(
  {
    mentorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    technology: { type: String, required: true },
    studentName: { type: String, required: true },
    scheduledAt: { type: Date, required: true },
    meetingKey: { type: String, required: true, unique: true },
  status: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED'],
    default: 'PENDING',
  },
    transcript: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Meeting', meetingSchema);
