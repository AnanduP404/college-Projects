require('dotenv').config();
const app = require('./app');
const pool = require('./config/db');

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('Connected to Supabase PostgreSQL database.');
  } catch (err) {
    console.error('Warning: Could not verify PostgreSQL connection on startup:', err.message);
  }

  app.listen(PORT, () => {
    console.log(`CampusFind Backend API listening on http://localhost:${PORT}`);
  });
}

start();
