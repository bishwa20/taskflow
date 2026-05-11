const jwt = require('jsonwebtoken');
const { db } = require('../db/database');

const JWT_SECRET = process.env.JWT_SECRET || 'taskflow-secret-2024-change-in-prod';

async function authenticate(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'No token provided' });
  try {
    const payload = jwt.verify(auth.slice(7), JWT_SECRET);
    const user = await db.get_p('SELECT id, name, email, role, avatar FROM users WHERE id = ?', [payload.id]);
    if (!user) return res.status(401).json({ error: 'User not found' });
    req.user = user;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  next();
}

async function requireProjectAccess(req, res, next) {
  const projectId = req.params.projectId || req.body.project_id || req.query.project_id;
  if (!projectId) return next();
  if (req.user.role === 'admin') return next();
  const member = await db.get_p('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, req.user.id]);
  if (!member) return res.status(403).json({ error: 'Not a member of this project' });
  req.projectRole = member.role;
  next();
}

async function requireProjectAdmin(req, res, next) {
  const projectId = req.params.projectId || req.body.project_id;
  if (!projectId) return next();
  if (req.user.role === 'admin') return next();
  const member = await db.get_p('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, req.user.id]);
  if (!member || member.role !== 'admin') return res.status(403).json({ error: 'Project admin access required' });
  next();
}

function generateToken(user) {
  return jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

module.exports = { authenticate, requireAdmin, requireProjectAccess, requireProjectAdmin, generateToken };
