const axios = require('axios');
const AdminSettings = require('../models/adminSettings');

async function getDeepgramKey() {
  const settings = await AdminSettings.getConfig();
  return settings?.deepgramApiKey || process.env.DEEPGRAM_API_KEY;
}

async function transcribeAudio(buffer) {
  const apiKey = await getDeepgramKey();
  if (!apiKey) throw new Error('Deepgram API key not configured');

  const resp = await axios.post(
    'https://api.deepgram.com/v1/listen',
    buffer,
    {
      headers: {
        Authorization: `Token ${apiKey}`,
        'Content-Type': 'audio/wav'
      }
    }
  );
  return resp.data;
}

module.exports = { transcribeAudio };
