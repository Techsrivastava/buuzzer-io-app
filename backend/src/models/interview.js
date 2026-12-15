const mongoose = require('mongoose');

const interviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    jobDescription: { type: String },
    resumeText: { type: String },
    scheduledAt: { type: Date, required: true },
    durationMinutes: { type: Number, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED'],
      default: 'PENDING'
    },
    totalSessionSeconds: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Interview', interviewSchema);
