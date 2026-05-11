const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDB } = require('./db/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api', require('./routes/misc'));

// Health + root
app.get('/', (req, res) => res.send('TaskFlow API running 🚀'));
app.get('/api/health', (req, res) =>
  res.json({ status: 'ok', time: new Date().toISOString() })
);

// SPA fallback
app.get('*', (req, res) =>
  res.sendFile(path.join(__dirname, '../public/index.html'))
);

// Error handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

// 🚀 START SERVER FIRST (CRITICAL FOR RAILWAY)
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});

// THEN INIT DB (non-blocking)
initDB()
  .then(() => console.log('✅ Database initialized'))
  .catch((err) => console.error('❌ DB Init Failed:', err));