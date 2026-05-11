const router = require('express').Router();
const { db, logActivity } = require('../db/database');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.get('/', async (req, res) => {
  try {
    const { project_id, status, priority, assignee_id } = req.query;
    let sql = `
      SELECT t.*, u1.name as assignee_name, u1.avatar as assignee_avatar,
        u2.name as creator_name, p.name as project_name, p.color as project_color
      FROM tasks t
      LEFT JOIN users u1 ON t.assignee_id = u1.id
      LEFT JOIN users u2 ON t.creator_id = u2.id
      LEFT JOIN projects p ON t.project_id = p.id WHERE 1=1`;
    const params = [];
    if (req.user.role !== 'admin') {
      sql += ' AND t.project_id IN (SELECT project_id FROM project_members WHERE user_id = ?)';
      params.push(req.user.id);
    }
    if (project_id) { sql += ' AND t.project_id = ?'; params.push(project_id); }
    if (status) { sql += ' AND t.status = ?'; params.push(status); }
    if (priority) { sql += ' AND t.priority = ?'; params.push(priority); }
    if (assignee_id) { sql += ' AND t.assignee_id = ?'; params.push(assignee_id); }
    sql += ` ORDER BY CASE t.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END, t.created_at DESC`;
    const tasks = await db.all_p(sql, params);
    res.json({ tasks });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', async (req, res) => {
  try {
    const { title, description, project_id, assignee_id, priority, due_date, status } = req.body;
    if (!title) return res.status(400).json({ error: 'Title is required' });
    if (!project_id) return res.status(400).json({ error: 'project_id is required' });
    if (req.user.role !== 'admin') {
      const member = await db.get_p('SELECT id FROM project_members WHERE project_id = ? AND user_id = ?', [project_id, req.user.id]);
      if (!member) return res.status(403).json({ error: 'Not a project member' });
    }
    const result = await db.run_p(
      'INSERT INTO tasks (title, description, project_id, assignee_id, creator_id, priority, due_date, status) VALUES (?,?,?,?,?,?,?,?)',
      [title.trim(), description || null, project_id, assignee_id || null, req.user.id, priority || 'medium', due_date || null, status || 'todo']
    );
    const task = await db.get_p(`
      SELECT t.*, u1.name as assignee_name, u1.avatar as assignee_avatar,
        u2.name as creator_name, p.name as project_name, p.color as project_color
      FROM tasks t LEFT JOIN users u1 ON t.assignee_id = u1.id
      LEFT JOIN users u2 ON t.creator_id = u2.id LEFT JOIN projects p ON t.project_id = p.id
      WHERE t.id = ?`, [result.lastInsertRowid]);
    await logActivity(req.user.id, project_id, task.id, 'task_created', { title });
    res.status(201).json({ task });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const task = await db.get_p(`
      SELECT t.*, u1.name as assignee_name, u1.avatar as assignee_avatar,
        u2.name as creator_name, p.name as project_name, p.color as project_color
      FROM tasks t LEFT JOIN users u1 ON t.assignee_id = u1.id
      LEFT JOIN users u2 ON t.creator_id = u2.id LEFT JOIN projects p ON t.project_id = p.id
      WHERE t.id = ?`, [req.params.id]);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    if (req.user.role !== 'admin') {
      const member = await db.get_p('SELECT id FROM project_members WHERE project_id = ? AND user_id = ?', [task.project_id, req.user.id]);
      if (!member) return res.status(403).json({ error: 'Access denied' });
    }
    const comments = await db.all_p(`
      SELECT c.*, u.name as user_name, u.avatar as user_avatar
      FROM comments c JOIN users u ON c.user_id = u.id WHERE c.task_id = ? ORDER BY c.created_at ASC`, [req.params.id]);
    res.json({ task, comments });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', async (req, res) => {
  try {
    const task = await db.get_p('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    if (req.user.role !== 'admin') {
      const member = await db.get_p('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [task.project_id, req.user.id]);
      if (!member) return res.status(403).json({ error: 'Access denied' });
    }
    const { title, description, status, priority, assignee_id, due_date } = req.body;
    await db.run_p(
      'UPDATE tasks SET title=?, description=?, status=?, priority=?, assignee_id=?, due_date=?, updated_at=CURRENT_TIMESTAMP WHERE id=?',
      [title || task.title, description !== undefined ? description : task.description,
       status || task.status, priority || task.priority,
       assignee_id !== undefined ? (assignee_id || null) : task.assignee_id,
       due_date !== undefined ? (due_date || null) : task.due_date, req.params.id]
    );
    if (status && status !== task.status) await logActivity(req.user.id, task.project_id, task.id, 'task_status_changed', { from: task.status, to: status });
    const updated = await db.get_p(`
      SELECT t.*, u1.name as assignee_name, u1.avatar as assignee_avatar,
        u2.name as creator_name, p.name as project_name, p.color as project_color
      FROM tasks t LEFT JOIN users u1 ON t.assignee_id = u1.id
      LEFT JOIN users u2 ON t.creator_id = u2.id LEFT JOIN projects p ON t.project_id = p.id
      WHERE t.id = ?`, [req.params.id]);
    res.json({ task: updated });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', async (req, res) => {
  try {
    const task = await db.get_p('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (!task) return res.status(404).json({ error: 'Not found' });
    if (req.user.role !== 'admin') {
      const member = await db.get_p('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?', [task.project_id, req.user.id]);
      if (!member || (member.role !== 'admin' && task.creator_id !== req.user.id))
        return res.status(403).json({ error: 'Cannot delete this task' });
    }
    await db.run_p('DELETE FROM tasks WHERE id = ?', [req.params.id]);
    res.json({ message: 'Task deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:id/comments', async (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: 'Content required' });
    const task = await db.get_p('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    if (req.user.role !== 'admin') {
      const member = await db.get_p('SELECT id FROM project_members WHERE project_id = ? AND user_id = ?', [task.project_id, req.user.id]);
      if (!member) return res.status(403).json({ error: 'Access denied' });
    }
    const result = await db.run_p('INSERT INTO comments (task_id, user_id, content) VALUES (?, ?, ?)', [req.params.id, req.user.id, content.trim()]);
    const comment = await db.get_p(`
      SELECT c.*, u.name as user_name, u.avatar as user_avatar
      FROM comments c JOIN users u ON c.user_id = u.id WHERE c.id = ?`, [result.lastInsertRowid]);
    await logActivity(req.user.id, task.project_id, task.id, 'comment_added', { task_title: task.title });
    res.status(201).json({ comment });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
