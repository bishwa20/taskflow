const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { db } = require('../db/database');
const { generateToken, authenticate } = require('../middleware/auth');

router.post('/signup', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Invalid email address' });

    const existing = await db.get_p('SELECT id FROM users WHERE email = ?', [email.toLowerCase().trim()]);
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const count = await db.get_p('SELECT COUNT(*) as c FROM users');
    const assignedRole = count.c === 0 ? 'admin' : (role === 'admin' ? 'admin' : 'member');
    const hashed = bcrypt.hashSync(password, 10);
    const avatar = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}&backgroundColor=6366f1`;

    const result = await db.run_p(
      'INSERT INTO users (name, email, password, role, avatar) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), email.toLowerCase().trim(), hashed, assignedRole, avatar]
    );
    const user = await db.get_p('SELECT id, name, email, role, avatar FROM users WHERE id = ?', [result.lastInsertRowid]);
    const token = generateToken(user);
    res.status(201).json({ user, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    const user = await db.get_p('SELECT * FROM users WHERE email = ?', [email.toLowerCase().trim()]);
    if (!user || !bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: 'Invalid credentials' });
    const { password: _, ...safeUser } = user;
    res.json({ user: safeUser, token: generateToken(safeUser) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

router.put('/profile', authenticate, async (req, res) => {
  try {
    const { name, avatar } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    await db.run_p('UPDATE users SET name = ?, avatar = ? WHERE id = ?', [name.trim(), avatar || req.user.avatar, req.user.id]);
    const user = await db.get_p('SELECT id, name, email, role, avatar FROM users WHERE id = ?', [req.user.id]);
    res.json({ user });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
