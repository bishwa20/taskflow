const router = require('express').Router();
const { db, logActivity } = require('../db/database');
const { authenticate, requireProjectAccess, requireProjectAdmin } = require('../middleware/auth');

router.use(authenticate);

router.get('/', async (req, res) => {
  try {
    let projects;
    if (req.user.role === 'admin') {
      projects = await db.all_p(`
        SELECT p.*, u.name as owner_name,
          (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) as task_count,
          (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'done') as done_count,
          (SELECT COUNT(*) FROM project_members pm WHERE pm.project_id = p.id) as member_count
        FROM projects p JOIN users u ON p.owner_id = u.id ORDER BY p.created_at DESC`);
    } else {
      projects = await db.all_p(`
        SELECT p.*, u.name as owner_name, pm.role as my_role,
          (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) as task_count,
          (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'done') as done_count,
          (SELECT COUNT(*) FROM project_members pm2 WHERE pm2.project_id = p.id) as member_count
        FROM projects p JOIN users u ON p.owner_id = u.id
        JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
        ORDER BY p.created_at DESC`, [req.user.id]);
    }
    res.json({ projects });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', async (req, res) => {
  try {
    const { name, description, color, due_date } = req.body;
    if (!name) return res.status(400).json({ error: 'Project name is required' });
    const result = await db.run_p(
      'INSERT INTO projects (name, description, owner_id, color, due_date) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), description || null, req.user.id, color || '#6366f1', due_date || null]
    );
    await db.run_p('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)', [result.lastInsertRowid, req.user.id, 'admin']);
    const project = await db.get_p('SELECT * FROM projects WHERE id = ?', [result.lastInsertRowid]);
    await logActivity(req.user.id, project.id, null, 'project_created', { name });
    res.status(201).json({ project });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:projectId', requireProjectAccess, async (req, res) => {
  try {
    const project = await db.get_p(`
      SELECT p.*, u.name as owner_name,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) as task_count,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'done') as done_count
      FROM projects p JOIN users u ON p.owner_id = u.id WHERE p.id = ?`, [req.params.projectId]);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    const members = await db.all_p(`
      SELECT u.id, u.name, u.email, u.avatar, pm.role, pm.joined_at
      FROM project_members pm JOIN users u ON pm.user_id = u.id
      WHERE pm.project_id = ? ORDER BY pm.role DESC, u.name ASC`, [req.params.projectId]);
    res.json({ project, members });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:projectId', requireProjectAdmin, async (req, res) => {
  try {
    const { name, description, status, color, due_date } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    await db.run_p('UPDATE projects SET name=?, description=?, status=?, color=?, due_date=? WHERE id=?',
      [name.trim(), description || null, status || 'active', color || '#6366f1', due_date || null, req.params.projectId]);
    const project = await db.get_p('SELECT * FROM projects WHERE id = ?', [req.params.projectId]);
    res.json({ project });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:projectId', requireProjectAdmin, async (req, res) => {
  try {
    const project = await db.get_p('SELECT * FROM projects WHERE id = ?', [req.params.projectId]);
    if (!project) return res.status(404).json({ error: 'Not found' });
    if (req.user.role !== 'admin' && project.owner_id !== req.user.id)
      return res.status(403).json({ error: 'Only owner can delete project' });
    await db.run_p('DELETE FROM projects WHERE id = ?', [req.params.projectId]);
    res.json({ message: 'Project deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:projectId/members', requireProjectAdmin, async (req, res) => {
  try {
    const { email, role } = req.body;
    if (!email) return res.status(400).json({ error: 'Email required' });
    const user = await db.get_p('SELECT id, name, email, avatar FROM users WHERE email = ?', [email.toLowerCase().trim()]);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const existing = await db.get_p('SELECT id FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.projectId, user.id]);
    if (existing) return res.status(409).json({ error: 'User already a member' });
    await db.run_p('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)', [req.params.projectId, user.id, role || 'member']);
    await logActivity(req.user.id, req.params.projectId, null, 'member_added', { email });
    res.status(201).json({ message: 'Member added', user });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:projectId/members/:userId', requireProjectAdmin, async (req, res) => {
  try {
    await db.run_p('DELETE FROM project_members WHERE project_id = ? AND user_id = ?', [req.params.projectId, req.params.userId]);
    res.json({ message: 'Member removed' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:projectId/activity', requireProjectAccess, async (req, res) => {
  try {
    const logs = await db.all_p(`
      SELECT a.*, u.name as user_name, u.avatar as user_avatar
      FROM activity_log a LEFT JOIN users u ON a.user_id = u.id
      WHERE a.project_id = ? ORDER BY a.created_at DESC LIMIT 50`, [req.params.projectId]);
    res.json({ logs });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
