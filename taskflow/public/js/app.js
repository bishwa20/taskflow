/* ===== TASKFLOW APP ===== */
const App = (() => {
  let state = {
    user: null,
    currentProject: null,
    currentProjectRole: null,
    projectMembers: [],
    editingTask: null,
    editingProject: null,
    selectedColor: '#6366f1',
  };

  // ===== INIT =====
  async function init() {
    const token = API.getToken();
    if (token) {
      try {
        const { user } = await API.me();
        loginSuccess(user, false);
      } catch {
        API.removeToken();
        showAuth();
      }
    } else {
      showAuth();
    }
    bindEvents();
  }

  function showAuth() {
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('app').classList.add('hidden');
  }

  function showApp() {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
  }

  function loginSuccess(user, navigate = true) {
    state.user = user;
    // Update nav
    document.getElementById('nav-name').textContent = user.name;
    document.getElementById('nav-role').textContent = user.role;
    const navAvatar = document.getElementById('nav-avatar');
    navAvatar.src = user.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(user.name)}&backgroundColor=6366f1`;

    // Show admin links
    document.querySelectorAll('.admin-only').forEach(el => {
      el.classList.toggle('hidden', user.role !== 'admin');
    });

    showApp();
    if (navigate) loadDashboard();
  }

  // ===== AUTH EVENTS =====
  function bindEvents() {
    // Auth tabs
    document.querySelectorAll('.auth-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById('login-form').classList.toggle('hidden', tab.dataset.tab !== 'login');
        document.getElementById('signup-form').classList.toggle('hidden', tab.dataset.tab !== 'signup');
      });
    });

    // Login
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('login-error');
      errEl.classList.add('hidden');
      try {
        const { user, token } = await API.login(
          document.getElementById('login-email').value,
          document.getElementById('login-password').value
        );
        API.setToken(token);
        loginSuccess(user);
        loadDashboard();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    });

    // Signup
    document.getElementById('signup-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('signup-error');
      errEl.classList.add('hidden');
      try {
        const { user, token } = await API.signup(
          document.getElementById('signup-name').value,
          document.getElementById('signup-email').value,
          document.getElementById('signup-password').value,
          document.getElementById('signup-role').value
        );
        API.setToken(token);
        loginSuccess(user);
        loadDashboard();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    });

    // Logout
    document.getElementById('logout-btn').addEventListener('click', () => {
      API.removeToken();
      state.user = null;
      showAuth();
    });

    // Nav
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const page = item.dataset.page;
        if (page === 'dashboard') loadDashboard();
        else if (page === 'projects') loadProjects();
        else if (page === 'tasks') loadMyTasks();
        else if (page === 'team') loadTeam();
      });
    });

    // Back button
    document.getElementById('back-to-projects').addEventListener('click', () => loadProjects());

    // New Project
    document.getElementById('new-project-btn').addEventListener('click', () => openProjectModal());
    document.getElementById('edit-project-btn').addEventListener('click', () => openProjectModal(state.currentProject));

    // Project form
    document.getElementById('project-form').addEventListener('submit', handleProjectSubmit);

    // New Task
    document.getElementById('new-task-btn').addEventListener('click', () => openTaskModal());

    // Task form
    document.getElementById('task-form').addEventListener('submit', handleTaskSubmit);

    // Add member
    document.getElementById('add-member-btn').addEventListener('click', () => {
      document.getElementById('member-email').value = '';
      document.getElementById('member-form-error').classList.add('hidden');
      UI.openModal('member-modal');
    });

    // Member form
    document.getElementById('member-form').addEventListener('submit', handleMemberSubmit);

    // Comment form
    document.getElementById('comment-form').addEventListener('submit', handleCommentSubmit);

    // Modal closes
    document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
      btn.addEventListener('click', UI.closeModal);
    });
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target === document.getElementById('modal-overlay')) UI.closeModal();
    });

    // Color picker
    document.getElementById('color-picker').addEventListener('click', (e) => {
      const dot = e.target.closest('.color-dot');
      if (!dot) return;
      document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
      dot.classList.add('active');
      state.selectedColor = dot.dataset.color;
    });

    // Kanban tabs
    document.querySelectorAll('.kanban-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.kanban-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const view = tab.dataset.view;
        document.getElementById('kanban-board').classList.toggle('hidden', view !== 'board');
        document.getElementById('task-list-view').classList.toggle('hidden', view !== 'list');
        document.getElementById('members-view').classList.toggle('hidden', view !== 'members');
      });
    });

    // Task filters (My Tasks page)
    document.getElementById('task-filter-status').addEventListener('change', loadMyTasks);
    document.getElementById('task-filter-priority').addEventListener('change', loadMyTasks);

    // Task detail actions
    document.getElementById('task-edit-btn').addEventListener('click', () => {
      UI.closeModal();
      openTaskModal(state.editingTask);
    });
    document.getElementById('task-delete-btn').addEventListener('click', async () => {
      if (!confirm('Delete this task?')) return;
      try {
        await API.deleteTask(state.editingTask.id);
        UI.closeModal();
        UI.toast('Task deleted', 'success');
        if (state.currentProject) loadProjectDetail(state.currentProject.id);
        else loadMyTasks();
      } catch (err) {
        UI.toast(err.message, 'error');
      }
    });
  }

  // ===== DASHBOARD =====
  async function loadDashboard() {
    UI.showPage('dashboard');
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    document.getElementById('dashboard-greeting').textContent = `${greet}, ${state.user.name}`;

    try {
      const { stats, recent_tasks, overdue_tasks, my_tasks, activity } = await API.dashboard();

      document.getElementById('stat-total').textContent = stats.total_tasks;
      document.getElementById('stat-progress').textContent = stats.in_progress;
      document.getElementById('stat-done').textContent = stats.done;
      document.getElementById('stat-overdue').textContent = stats.overdue;
      document.getElementById('stat-mine').textContent = stats.my_tasks;
      document.getElementById('stat-projects').textContent = stats.total_projects;

      renderTaskList(document.getElementById('my-tasks-list'), my_tasks, 'No tasks assigned to you');
      renderTaskList(document.getElementById('overdue-tasks-list'), overdue_tasks, '✓ No overdue tasks');
      renderActivity(document.getElementById('activity-list'), activity);
    } catch (err) {
      UI.toast('Failed to load dashboard: ' + err.message, 'error');
    }
  }

  function renderTaskList(el, tasks, emptyMsg) {
    if (!tasks.length) { UI.setEmpty(el, emptyMsg); return; }
    el.innerHTML = tasks.map(t => `
      <div class="task-row task-row--${t.priority}" data-task-id="${t.id}">
        <div>
          <div class="task-row-title">${esc(t.title)}</div>
          <div class="task-row-project" style="color:${t.project_color}">${esc(t.project_name || '')}</div>
        </div>
        ${UI.priorityBadge(t.priority)}
        ${UI.statusBadge(t.status)}
        <div class="task-row-due ${UI.isOverdue(t.due_date) ? 'overdue' : ''}">${t.due_date ? UI.fmtDate(t.due_date) : ''}</div>
      </div>
    `).join('');
    el.querySelectorAll('.task-row').forEach(row => {
      row.addEventListener('click', () => openTaskDetail(row.dataset.taskId));
    });
  }

  function renderActivity(el, logs) {
    if (!logs.length) { UI.setEmpty(el, 'No recent activity'); return; }
    el.innerHTML = logs.map(a => `
      <div class="activity-item">
        ${UI.avatar(a.user_avatar, a.user_name, 28)}
        <div class="activity-text">
          <strong>${esc(a.user_name || 'System')}</strong>
          ${UI.actionLabel(a.action)}
          <span style="color:var(--text)">${a.details ? tryParseDetails(a) : ''}</span>
        </div>
        <div class="activity-time">${UI.relativeTime(a.created_at)}</div>
      </div>
    `).join('');
  }

  function tryParseDetails(a) {
    try {
      const d = JSON.parse(a.details);
      return esc(d.name || d.title || d.email || (d.from && d.to ? `${d.from} → ${d.to}` : '') || '');
    } catch { return ''; }
  }

  // ===== PROJECTS =====
  async function loadProjects() {
    UI.showPage('projects');
    const grid = document.getElementById('projects-grid');
    UI.setLoading(grid);
    try {
      const { projects } = await API.getProjects();
      if (!projects.length) { UI.setEmpty(grid, 'No projects yet. Create your first one!'); return; }
      grid.innerHTML = projects.map(p => renderProjectCard(p)).join('');
      grid.querySelectorAll('.project-card').forEach(card => {
        card.addEventListener('click', () => loadProjectDetail(card.dataset.id));
      });
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  function renderProjectCard(p) {
    const total = p.task_count || 0;
    const done = p.done_count || 0;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const statusColors = { active: 'var(--green)', archived: 'var(--text-3)', completed: 'var(--blue)' };

    return `
      <div class="project-card" data-id="${p.id}" style="border-top-color:${p.color};--project-color:${p.color}">
        <div class="project-card-header">
          <div class="project-card-name">${esc(p.name)}</div>
          <span class="badge" style="background:${statusColors[p.status]}22;color:${statusColors[p.status]}">${p.status}</span>
        </div>
        <div class="project-card-desc">${esc(p.description || 'No description')}</div>
        <div class="project-progress">
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-3);margin-bottom:6px;font-family:var(--font-mono)">
            <span>${done}/${total} tasks</span><span>${pct}%</span>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:${p.color}"></div></div>
        </div>
        <div class="project-meta">
          <div class="project-meta-info">${p.due_date ? '📅 ' + UI.fmtDate(p.due_date) : `${p.member_count} member${p.member_count !== 1 ? 's' : ''}`}</div>
          <div style="font-size:12px;color:var(--text-3)">${esc(p.owner_name)}</div>
        </div>
      </div>
    `;
  }

  async function loadProjectDetail(projectId) {
    UI.showPage('project-detail');
    // Reset view
    document.querySelectorAll('.kanban-tab').forEach((t, i) => t.classList.toggle('active', i === 0));
    document.getElementById('kanban-board').classList.remove('hidden');
    document.getElementById('task-list-view').classList.add('hidden');
    document.getElementById('members-view').classList.add('hidden');

    try {
      const { project, members } = await API.getProject(projectId);
      state.currentProject = project;
      state.projectMembers = members;

      // Determine current user's role in this project
      const myMembership = members.find(m => m.id === state.user.id);
      state.currentProjectRole = state.user.role === 'admin' ? 'admin' : (myMembership?.role || 'member');

      document.getElementById('detail-project-name').textContent = project.name;
      document.getElementById('detail-project-desc').textContent = project.description || '';

      // Show admin controls if project admin
      document.querySelectorAll('.admin-project-only').forEach(el => {
        el.classList.toggle('hidden', state.currentProjectRole !== 'admin');
      });

      // Load tasks
      const { tasks } = await API.getTasks({ project_id: projectId });
      renderKanban(tasks);
      renderTaskTable(tasks);
      renderMembers(members);

    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  function renderKanban(tasks) {
    const cols = ['todo', 'in_progress', 'review', 'done'];
    cols.forEach(status => {
      const col = document.getElementById('col-' + status);
      const count = document.getElementById('count-' + status);
      const filtered = tasks.filter(t => t.status === status);
      count.textContent = filtered.length;

      if (!filtered.length) {
        col.innerHTML = '<div class="empty-state" style="padding:20px 0;font-size:12px">Empty</div>';
        return;
      }

      col.innerHTML = filtered.map(t => `
        <div class="kanban-card kanban-card--${t.priority}" data-task-id="${t.id}">
          <div class="kanban-card-title">${esc(t.title)}</div>
          <div style="margin-bottom:6px">${UI.priorityBadge(t.priority)}</div>
          <div class="kanban-card-footer">
            <div class="kanban-card-due ${UI.isOverdue(t.due_date) ? 'overdue' : ''}">${t.due_date ? UI.fmtDate(t.due_date) : ''}</div>
            ${t.assignee_avatar ? UI.avatar(t.assignee_avatar, t.assignee_name, 22) : '<span></span>'}
          </div>
        </div>
      `).join('');

      col.querySelectorAll('.kanban-card').forEach(card => {
        card.addEventListener('click', () => openTaskDetail(card.dataset.taskId));
      });
    });
  }

  function renderTaskTable(tasks) {
    const tbody = document.getElementById('task-table-body');
    if (!tasks.length) { tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-3);padding:30px">No tasks</td></tr>'; return; }
    tbody.innerHTML = tasks.map(t => `
      <tr data-task-id="${t.id}">
        <td><strong>${esc(t.title)}</strong></td>
        <td>${UI.priorityBadge(t.priority)}</td>
        <td>${t.assignee_name ? `<div style="display:flex;align-items:center;gap:6px">${UI.avatar(t.assignee_avatar, t.assignee_name, 22)}<span>${esc(t.assignee_name)}</span></div>` : '<span style="color:var(--text-3)">—</span>'}</td>
        <td class="${UI.isOverdue(t.due_date) ? 'overdue' : ''}" style="${UI.isOverdue(t.due_date) ? 'color:var(--red)' : 'color:var(--text-3)'}">${t.due_date ? UI.fmtDate(t.due_date) : '—'}</td>
        <td>${UI.statusBadge(t.status)}</td>
        <td><button class="btn btn--ghost btn--sm" onclick="event.stopPropagation()">⋯</button></td>
      </tr>
    `).join('');
    tbody.querySelectorAll('tr[data-task-id]').forEach(row => {
      row.addEventListener('click', () => openTaskDetail(row.dataset.taskId));
    });
  }

  function renderMembers(members) {
    const list = document.getElementById('members-list');
    list.innerHTML = members.map(m => `
      <div class="member-row">
        ${UI.avatar(m.avatar, m.name, 40)}
        <div class="member-info">
          <div class="member-name">${esc(m.name)}</div>
          <div class="member-email">${esc(m.email)}</div>
        </div>
        <span class="badge ${m.role === 'admin' ? 'badge--urgent' : 'badge--medium'}">${m.role}</span>
        ${state.currentProjectRole === 'admin' && m.id !== state.user.id ? `
          <button class="btn btn--danger btn--sm" onclick="App.removeMember(${state.currentProject.id}, ${m.id})">Remove</button>
        ` : ''}
      </div>
    `).join('');
  }

  // ===== MY TASKS =====
  async function loadMyTasks() {
    UI.showPage('tasks');
    const el = document.getElementById('my-tasks-full');
    UI.setLoading(el);
    const status = document.getElementById('task-filter-status').value;
    const priority = document.getElementById('task-filter-priority').value;
    try {
      const params = { assignee_id: state.user.id };
      if (status) params.status = status;
      if (priority) params.priority = priority;
      const { tasks } = await API.getTasks(params);
      if (!tasks.length) { UI.setEmpty(el, 'No tasks match your filters'); return; }
      renderTaskList(el, tasks, 'No tasks');
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  // ===== TEAM (admin) =====
  async function loadTeam() {
    UI.showPage('team');
    const el = document.getElementById('team-list');
    UI.setLoading(el);
    try {
      const { users } = await API.getUsers();
      el.innerHTML = users.map(u => `
        <div class="team-member-row">
          ${UI.avatar(u.avatar, u.name, 44)}
          <div class="team-member-info">
            <div class="team-member-name">${esc(u.name)}</div>
            <div class="team-member-email">${esc(u.email)}</div>
            ${u.created_at ? `<div class="team-member-joined">Joined ${UI.fmtDate(u.created_at)}</div>` : ''}
          </div>
          <span class="badge ${u.role === 'admin' ? 'badge--urgent' : 'badge--medium'}">${u.role}</span>
          ${u.id !== state.user.id ? `
            <select class="filter-select" onchange="App.changeUserRole(${u.id}, this.value)" style="width:120px">
              <option value="member" ${u.role === 'member' ? 'selected' : ''}>Member</option>
              <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
            </select>
            <button class="btn btn--danger btn--sm" onclick="App.deleteUser(${u.id})">Remove</button>
          ` : '<span class="badge badge--done">You</span>'}
        </div>
      `).join('');
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  // ===== PROJECT MODAL =====
  function openProjectModal(project = null) {
    state.editingProject = project;
    document.getElementById('project-modal-title').textContent = project ? 'Edit Project' : 'New Project';
    document.getElementById('proj-name').value = project?.name || '';
    document.getElementById('proj-desc').value = project?.description || '';
    document.getElementById('proj-status').value = project?.status || 'active';
    document.getElementById('proj-due').value = project?.due_date || '';
    document.getElementById('project-form-error').classList.add('hidden');

    // Color
    const color = project?.color || '#6366f1';
    state.selectedColor = color;
    document.querySelectorAll('.color-dot').forEach(d => {
      d.classList.toggle('active', d.dataset.color === color);
    });

    UI.openModal('project-modal');
  }

  async function handleProjectSubmit(e) {
    e.preventDefault();
    const errEl = document.getElementById('project-form-error');
    errEl.classList.add('hidden');
    const data = {
      name: document.getElementById('proj-name').value,
      description: document.getElementById('proj-desc').value,
      status: document.getElementById('proj-status').value,
      due_date: document.getElementById('proj-due').value,
      color: state.selectedColor,
    };
    try {
      if (state.editingProject) {
        await API.updateProject(state.editingProject.id, data);
        UI.toast('Project updated', 'success');
      } else {
        await API.createProject(data);
        UI.toast('Project created!', 'success');
      }
      UI.closeModal();
      if (state.editingProject) loadProjectDetail(state.editingProject.id);
      else loadProjects();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  }

  // ===== TASK MODAL =====
  async function openTaskModal(task = null) {
    state.editingTask = task;
    document.getElementById('task-modal-title').textContent = task ? 'Edit Task' : 'New Task';
    document.getElementById('task-title').value = task?.title || '';
    document.getElementById('task-desc').value = task?.description || '';
    document.getElementById('task-priority').value = task?.priority || 'medium';
    document.getElementById('task-status').value = task?.status || 'todo';
    document.getElementById('task-due').value = task?.due_date || '';
    document.getElementById('task-form-error').classList.add('hidden');

    // Populate assignees
    const assigneeSelect = document.getElementById('task-assignee');
    assigneeSelect.innerHTML = '<option value="">Unassigned</option>';
    try {
      let users;
      if (state.currentProject) {
        users = state.projectMembers;
      } else {
        const res = await API.getUsers();
        users = res.users;
      }
      users.forEach(u => {
        const opt = document.createElement('option');
        opt.value = u.id;
        opt.textContent = u.name;
        if (task?.assignee_id === u.id) opt.selected = true;
        assigneeSelect.appendChild(opt);
      });
    } catch {}

    UI.openModal('task-modal');
  }

  async function handleTaskSubmit(e) {
    e.preventDefault();
    const errEl = document.getElementById('task-form-error');
    errEl.classList.add('hidden');
    const data = {
      title: document.getElementById('task-title').value,
      description: document.getElementById('task-desc').value,
      priority: document.getElementById('task-priority').value,
      status: document.getElementById('task-status').value,
      assignee_id: document.getElementById('task-assignee').value || null,
      due_date: document.getElementById('task-due').value || null,
      project_id: state.currentProject?.id,
    };
    try {
      if (state.editingTask) {
        await API.updateTask(state.editingTask.id, data);
        UI.toast('Task updated', 'success');
      } else {
        await API.createTask(data);
        UI.toast('Task created!', 'success');
      }
      UI.closeModal();
      if (state.currentProject) loadProjectDetail(state.currentProject.id);
      else loadMyTasks();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  }

  // ===== TASK DETAIL =====
  async function openTaskDetail(taskId) {
    try {
      const { task, comments } = await API.getTask(taskId);
      state.editingTask = task;

      document.getElementById('task-detail-title').textContent = task.title;
      document.getElementById('task-detail-meta').innerHTML = UI.priorityBadge(task.priority) + ' ' + UI.statusBadge(task.status);

      document.getElementById('task-detail-info').innerHTML = `
        <div class="task-info-item"><strong>Project</strong>${esc(task.project_name || '—')}</div>
        <div class="task-info-item"><strong>Assignee</strong>${esc(task.assignee_name || 'Unassigned')}</div>
        <div class="task-info-item"><strong>Creator</strong>${esc(task.creator_name || '—')}</div>
        <div class="task-info-item"><strong>Due</strong>${task.due_date ? UI.fmtDate(task.due_date) : 'No date'}</div>
        <div class="task-info-item"><strong>Created</strong>${UI.fmtDate(task.created_at)}</div>
      `;

      document.getElementById('task-detail-desc').textContent = task.description || 'No description provided.';

      // Status buttons
      const statuses = [
        { key: 'todo', label: 'To Do' },
        { key: 'in_progress', label: 'In Progress' },
        { key: 'review', label: 'Review' },
        { key: 'done', label: 'Done' },
      ];
      document.getElementById('status-buttons').innerHTML = statuses.map(s => `
        <button class="status-btn status-btn--${s.key} ${task.status === s.key ? 'active' : ''}" data-status="${s.key}">${s.label}</button>
      `).join('');
      document.querySelectorAll('.status-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          try {
            await API.updateTask(task.id, { status: btn.dataset.status });
            state.editingTask.status = btn.dataset.status;
            document.querySelectorAll('.status-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById('task-detail-meta').innerHTML = UI.priorityBadge(task.priority) + ' ' + UI.statusBadge(btn.dataset.status);
            UI.toast('Status updated', 'success');
            if (state.currentProject) loadProjectDetail(state.currentProject.id);
          } catch (err) { UI.toast(err.message, 'error'); }
        });
      });

      // Comments
      renderComments(comments);
      document.getElementById('comment-input').value = '';

      UI.openModal('task-detail-modal');
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  function renderComments(comments) {
    const el = document.getElementById('comments-list');
    if (!comments.length) { el.innerHTML = '<div class="empty-state" style="padding:10px 0;font-size:12px">No comments yet</div>'; return; }
    el.innerHTML = comments.map(c => `
      <div class="comment">
        <div class="comment-header">
          ${UI.avatar(c.user_avatar, c.user_name, 22)}
          <span class="comment-author">${esc(c.user_name)}</span>
          <span class="comment-time">${UI.relativeTime(c.created_at)}</span>
        </div>
        <div class="comment-body">${esc(c.content)}</div>
      </div>
    `).join('');
    el.scrollTop = el.scrollHeight;
  }

  async function handleCommentSubmit(e) {
    e.preventDefault();
    const content = document.getElementById('comment-input').value.trim();
    if (!content || !state.editingTask) return;
    try {
      const { comment } = await API.addComment(state.editingTask.id, content);
      document.getElementById('comment-input').value = '';
      // Re-fetch and render
      const { comments } = await API.getTask(state.editingTask.id);
      renderComments(comments);
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  // ===== MEMBER MODAL =====
  async function handleMemberSubmit(e) {
    e.preventDefault();
    const errEl = document.getElementById('member-form-error');
    errEl.classList.add('hidden');
    try {
      const email = document.getElementById('member-email').value;
      const role = document.getElementById('member-role').value;
      await API.addMember(state.currentProject.id, email, role);
      UI.toast('Member added!', 'success');
      UI.closeModal();
      loadProjectDetail(state.currentProject.id);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  }

  // ===== PUBLIC ACTIONS =====
  async function removeMember(projectId, userId) {
    if (!confirm('Remove this member?')) return;
    try {
      await API.removeMember(projectId, userId);
      UI.toast('Member removed', 'success');
      loadProjectDetail(projectId);
    } catch (err) { UI.toast(err.message, 'error'); }
  }

  async function changeUserRole(userId, role) {
    try {
      await API.updateUserRole(userId, role);
      UI.toast('Role updated', 'success');
    } catch (err) { UI.toast(err.message, 'error'); }
  }

  async function deleteUser(userId) {
    if (!confirm('Remove this user?')) return;
    try {
      await API.deleteUser(userId);
      UI.toast('User removed', 'success');
      loadTeam();
    } catch (err) { UI.toast(err.message, 'error'); }
  }

  // ===== UTILS =====
  function esc(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  return { init, removeMember, changeUserRole, deleteUser };
})();

document.addEventListener('DOMContentLoaded', () => App.init());
