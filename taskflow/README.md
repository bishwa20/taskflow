# TaskFlow — Team Task Manager

> Full-stack team collaboration platform with role-based access control, Kanban boards, and activity tracking.

## Live Demo
**URL:** `https://your-app.up.railway.app`  
**Demo:** admin@taskflow.com / admin123

---

## Features
- JWT Authentication (Signup/Login)
- Project & Team Management with role-based access
- Task CRUD with priority, status, assignee, due dates
- Kanban Board + List View
- Dashboard with stats, overdue alerts, activity feed
- Threaded task comments
- Global Admin + Project Admin + Member roles

## Tech Stack
- **Backend:** Node.js + Express + SQLite (better-sqlite3)
- **Auth:** JWT + bcrypt
- **Frontend:** Vanilla SPA (HTML/CSS/JS)
- **Deploy:** Railway

## Local Development

```bash
git clone https://github.com/yourusername/taskflow
cd taskflow
npm install
cp .env.example .env   # set JWT_SECRET
npm run dev            # http://localhost:3000
```

## Railway Deployment

1. Push to GitHub
2. New Railway project → Deploy from GitHub repo  
3. Set env vars: `JWT_SECRET`, `DB_DIR=/data`, `PORT=3000`
4. Add Railway Volume at `/data` (for SQLite persistence)
5. Deploy → get public URL

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/signup | Register |
| POST | /api/auth/login | Login → JWT |
| GET | /api/auth/me | Current user |
| GET | /api/projects | List projects |
| POST | /api/projects | Create project |
| GET/PUT/DELETE | /api/projects/:id | Project CRUD |
| POST | /api/projects/:id/members | Add member |
| GET | /api/tasks | List tasks (filters) |
| POST | /api/tasks | Create task |
| GET/PUT/DELETE | /api/tasks/:id | Task CRUD |
| POST | /api/tasks/:id/comments | Comment |
| GET | /api/dashboard | Stats + feeds |
| GET | /api/users | User list |

## RBAC Summary

| Action | Global Admin | Project Admin | Member |
|--------|-------------|---------------|--------|
| All projects | ✅ | ❌ | ❌ |
| Manage members | ✅ | ✅ | ❌ |
| Create tasks | ✅ | ✅ | ✅ |
| Edit any task | ✅ | ✅ | Own only |
| Delete task | ✅ | ✅ | Own only |
| Manage users | ✅ | ❌ | ❌ |

## Database Schema

```
users, projects, project_members, tasks, comments, activity_log
```

All tables with proper FK constraints and cascade deletes.
