const mongoose = require('mongoose');

const adminSettingsSchema = new mongoose.Schema(
  {
    defaultProvider: {
      type: String,
      enum: ['openai', 'gemini', 'deepseek'],
      default: 'openai'
    },
    openaiApiKey: { type: String },
    geminiApiKey: { type: String },
    deepseekApiKey: { type: String },
    deepgramApiKey: { type: String },
    /*
     * Support contact number that is displayed on the landing page.
     * Updated through the admin panel so users always see the current value.
     */
    supportPhone: { type: String, default: '4567892345' }
  },
  { timestamps: true }
);

adminSettingsSchema.statics.getConfig = async function () {
  let config = await this.findOne();
  if (!config) {
    config = await this.create({});
  }
  return config;
};

module.exports = mongoose.model('AdminSettings', adminSettingsSchema);
