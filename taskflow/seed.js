const { db, initDB } = require('./src/db/database');
const bcrypt = require('bcryptjs');

async function seed() {
  await initDB();
  console.log('🌱 Seeding demo data...');

  await db.exec_p('DELETE FROM comments; DELETE FROM tasks; DELETE FROM project_members; DELETE FROM projects; DELETE FROM activity_log; DELETE FROM users;');

  const users = [
    { name: 'Admin User', email: 'admin@taskflow.com', password: 'admin123', role: 'admin' },
    { name: 'Sarah Chen', email: 'sarah@taskflow.com', password: 'password123', role: 'member' },
    { name: 'Marcus Williams', email: 'marcus@taskflow.com', password: 'password123', role: 'member' },
    { name: 'Priya Patel', email: 'priya@taskflow.com', password: 'password123', role: 'member' },
  ];

  const userIds = {};
  for (const u of users) {
    const hash = bcrypt.hashSync(u.password, 10);
    const avatar = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(u.name)}&backgroundColor=6366f1`;
    const r = await db.run_p('INSERT INTO users (name, email, password, role, avatar) VALUES (?,?,?,?,?)', [u.name, u.email, hash, u.role, avatar]);
    userIds[u.email] = r.lastInsertRowid;
  }

  const adminId = userIds['admin@taskflow.com'];
  const sarahId = userIds['sarah@taskflow.com'];
  const marcusId = userIds['marcus@taskflow.com'];
  const priyaId = userIds['priya@taskflow.com'];

  const projects = [
    { name: 'Website Redesign', description: 'Complete overhaul of the marketing website', color: '#6366f1', owner_id: adminId },
    { name: 'Mobile App v2', description: 'Second major version with new features', color: '#f43f5e', owner_id: sarahId },
    { name: 'API Integration', description: 'Third-party API integrations for payments', color: '#10b981', owner_id: adminId },
  ];

  const projectIds = {};
  for (const p of projects) {
    const r = await db.run_p('INSERT INTO projects (name, description, color, owner_id) VALUES (?,?,?,?)', [p.name, p.description, p.color, p.owner_id]);
    projectIds[p.name] = r.lastInsertRowid;
    await db.run_p('INSERT INTO project_members (project_id, user_id, role) VALUES (?,?,?)', [r.lastInsertRowid, p.owner_id, 'admin']);
  }

  const wp = projectIds['Website Redesign'];
  const mp = projectIds['Mobile App v2'];
  const ap = projectIds['API Integration'];

  const memberships = [
    [wp, sarahId, 'member'], [wp, marcusId, 'admin'],
    [mp, adminId, 'member'], [mp, priyaId, 'member'],
    [ap, sarahId, 'admin'], [ap, marcusId, 'member'], [ap, priyaId, 'member'],
  ];
  for (const [pid, uid, role] of memberships) {
    await db.run_p('INSERT OR IGNORE INTO project_members (project_id, user_id, role) VALUES (?,?,?)', [pid, uid, role]);
  }

  const d = (days) => { const d2 = new Date(); d2.setDate(d2.getDate() + days); return d2.toISOString().split('T')[0]; };

  const tasks = [
    { title: 'Design new homepage mockup', project_id: wp, creator_id: adminId, assignee_id: sarahId, priority: 'high', status: 'done', due_date: d(-5) },
    { title: 'Implement design system tokens', project_id: wp, creator_id: marcusId, assignee_id: marcusId, priority: 'urgent', status: 'in_progress', due_date: d(2) },
    { title: 'Write copy for About page', project_id: wp, creator_id: adminId, assignee_id: adminId, priority: 'medium', status: 'todo', due_date: d(7) },
    { title: 'SEO audit and fixes', project_id: wp, creator_id: marcusId, assignee_id: sarahId, priority: 'high', status: 'review', due_date: d(-1) },
    { title: 'User authentication flow', project_id: mp, creator_id: sarahId, assignee_id: sarahId, priority: 'urgent', status: 'in_progress', due_date: d(1) },
    { title: 'Push notification system', project_id: mp, creator_id: sarahId, assignee_id: priyaId, priority: 'high', status: 'todo', due_date: d(10) },
    { title: 'Stripe payment integration', project_id: ap, creator_id: adminId, assignee_id: sarahId, priority: 'urgent', status: 'in_progress', due_date: d(-2) },
    { title: 'API rate limiting', project_id: ap, creator_id: marcusId, assignee_id: marcusId, priority: 'high', status: 'todo', due_date: d(-3) },
  ];

  for (const t of tasks) {
    await db.run_p(
      'INSERT INTO tasks (title, project_id, creator_id, assignee_id, priority, status, due_date) VALUES (?,?,?,?,?,?,?)',
      [t.title, t.project_id, t.creator_id, t.assignee_id, t.priority, t.status, t.due_date]
    );
  }

  console.log('✅ Seed complete!');
  console.log('');
  console.log('Demo accounts:');
  console.log('  admin@taskflow.com  / admin123');
  console.log('  sarah@taskflow.com  / password123');
  console.log('  marcus@taskflow.com / password123');
  console.log('  priya@taskflow.com  / password123');
  process.exit(0);
}

seed().catch(err => { console.error(err); process.exit(1); });
