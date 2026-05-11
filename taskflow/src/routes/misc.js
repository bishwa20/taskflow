const router = require('express').Router();
const { db } = require('../db/database');
const { authenticate, requireAdmin } = require('../middleware/auth');

router.use(authenticate);

router.get('/dashboard', async (req, res) => {
  try {
    const userId = req.user.id;
    const isAdmin = req.user.role === 'admin';
    const memberFilter = isAdmin ? '' : `AND t.project_id IN (SELECT project_id FROM project_members WHERE user_id = ${userId})`;
    const projFilter = isAdmin ? '' : `AND p.id IN (SELECT project_id FROM project_members WHERE user_id = ${userId})`;

    const [total, todo, inprog, review, done, overdue, mine, totalProj] = await Promise.all([
      db.get_p(`SELECT COUNT(*) as c FROM tasks t WHERE 1=1 ${memberFilter}`),
      db.get_p(`SELECT COUNT(*) as c FROM tasks t WHERE t.status='todo' ${memberFilter}`),
      db.get_p(`SELECT COUNT(*) as c FROM tasks t WHERE t.status='in_progress' ${memberFilter}`),
      db.get_p(`SELECT COUNT(*) as c FROM tasks t WHERE t.status='review' ${memberFilter}`),
      db.get_p(`SELECT COUNT(*) as c FROM tasks t WHERE t.status='done' ${memberFilter}`),
      db.get_p(`SELECT COUNT(*) as c FROM tasks t WHERE t.status != 'done' AND t.due_date < date('now') ${memberFilter}`),
      db.get_p(`SELECT COUNT(*) as c FROM tasks WHERE assignee_id = ?`, [userId]),
      db.get_p(`SELECT COUNT(*) as c FROM projects p WHERE 1=1 ${projFilter}`),
    ]);

    const stats = {
      total_tasks: total.c, todo: todo.c, in_progress: inprog.c,
      review: review.c, done: done.c, overdue: overdue.c,
      my_tasks: mine.c, total_projects: totalProj.c
    };

    const taskJoin = `FROM tasks t LEFT JOIN users u ON t.assignee_id = u.id LEFT JOIN projects p ON t.project_id = p.id WHERE 1=1 ${memberFilter}`;

    const [recent_tasks, overdue_tasks, my_tasks, activity] = await Promise.all([
      db.all_p(`SELECT t.*, u.name as assignee_name, u.avatar as assignee_avatar, p.name as project_name, p.color as project_color ${taskJoin} ORDER BY t.updated_at DESC LIMIT 10`),
      db.all_p(`SELECT t.*, u.name as assignee_name, u.avatar as assignee_avatar, p.name as project_name, p.color as project_color ${taskJoin} AND t.status != 'done' AND t.due_date < date('now') ORDER BY t.due_date ASC LIMIT 10`),
      db.all_p(`SELECT t.*, u.name as assignee_name, u.avatar as assignee_avatar, p.name as project_name, p.color as project_color FROM tasks t LEFT JOIN users u ON t.assignee_id = u.id LEFT JOIN projects p ON t.project_id = p.id WHERE t.assignee_id = ? AND t.status != 'done' ORDER BY t.due_date ASC LIMIT 10`, [userId]),
      db.all_p(`SELECT a.*, u.name as user_name, u.avatar as user_avatar FROM activity_log a LEFT JOIN users u ON a.user_id = u.id WHERE 1=1 ${isAdmin ? '' : `AND a.project_id IN (SELECT project_id FROM project_members WHERE user_id = ${userId})`} ORDER BY a.created_at DESC LIMIT 20`),
    ]);

    res.json({ stats, recent_tasks, overdue_tasks, my_tasks, activity });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/users', async (req, res) => {
  try {
    let users;
    if (req.user.role === 'admin') {
      users = await db.all_p('SELECT id, name, email, role, avatar, created_at FROM users ORDER BY name ASC');
    } else {
      users = await db.all_p(`
        SELECT DISTINCT u.id, u.name, u.email, u.role, u.avatar FROM users u
        JOIN project_members pm ON pm.user_id = u.id
        WHERE pm.project_id IN (SELECT project_id FROM project_members WHERE user_id = ?)
        ORDER BY u.name ASC`, [req.user.id]);
    }
    res.json({ users });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/users/:id/role', requireAdmin, async (req, res) => {
  try {
    const { role } = req.body;
    if (!['admin', 'member'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
    if (parseInt(req.params.id) === req.user.id) return res.status(400).json({ error: 'Cannot change your own role' });
    await db.run_p('UPDATE users SET role = ? WHERE id = ?', [role, req.params.id]);
    res.json({ message: 'Role updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/users/:id', requireAdmin, async (req, res) => {
  try {
    if (parseInt(req.params.id) === req.user.id) return res.status(400).json({ error: 'Cannot delete yourself' });
    await db.run_p('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ message: 'User deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
