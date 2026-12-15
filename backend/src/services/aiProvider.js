const axios = require('axios');
const AdminSettings = require('../models/adminSettings');

async function callAI({ provider, messages }) {
  const settings = await AdminSettings.getConfig();
  const effectiveProvider = provider || settings?.defaultProvider || 'openai';

  if (effectiveProvider === 'openai') {
    const apiKey = settings?.openaiApiKey || process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error('OpenAI API key not configured');
    const resp = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-4.1-mini',
        messages
      },
      { headers: { Authorization: `Bearer ${apiKey}` } }
    );
    return resp.data.choices[0].message.content;
  }

  if (effectiveProvider === 'gemini') {
    const apiKey = settings?.geminiApiKey || process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('Gemini API key not configured');
    const prompt = messages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n');

    const resp = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      { contents: [{ parts: [{ text: prompt }] }] }
    );
    return resp.data.candidates[0].content.parts[0].text;
  }

  if (effectiveProvider === 'deepseek') {
    const apiKey = settings?.deepseekApiKey || process.env.DEEPSEEK_API_KEY;
    if (!apiKey) throw new Error('DeepSeek API key not configured');
    const resp = await axios.post(
      'https://api.deepseek.com/chat/completions',
      {
        model: 'deepseek-chat',
        messages
      },
      { headers: { Authorization: `Bearer ${apiKey}` } }
    );
    return resp.data.choices[0].message.content;
  }

  throw new Error(`Unsupported provider: ${effectiveProvider}`);
}

module.exports = { callAI };
