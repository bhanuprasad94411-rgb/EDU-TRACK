require('dotenv').config();
const connectDB = require('./config/db');
const app = require('./app');

const PORT = Number(process.env.PORT) || 5000;

const start = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`EduTrack API server running on http://localhost:${PORT}`);
    console.log(
      `AI Provider mode: ${process.env.AI_PROVIDER || 'auto'} (Gemini key: ${
        process.env.GEMINI_API_KEY ? 'set' : 'unset'
      }, OpenAI key: ${process.env.OPENAI_API_KEY ? 'set' : 'unset'})`
    );
  });
};

start();
