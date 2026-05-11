/* ===== UI HELPERS ===== */
const UI = (() => {

  // Toast notifications
  function toast(msg, type = 'info') {
    const c = document.getElementById('toast-container');
    const t = document.createElement('div');
    t.className = `toast toast--${type}`;
    t.textContent = msg;
    c.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  // Format date
  function fmtDate(d) {
    if (!d) return '';
    const date = new Date(d + (d.includes('T') ? '' : 'T00:00:00'));
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function isOverdue(d) {
    if (!d) return false;
    return new Date(d + 'T00:00:00') < new Date(new Date().toDateString());
  }

  function relativeTime(d) {
    if (!d) return '';
    const diff = Date.now() - new Date(d).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  // Priority badge
  function priorityBadge(p) {
    return `<span class="badge badge--${p}">${p}</span>`;
  }

  // Status badge
  function statusBadge(s) {
    const labels = { todo: 'To Do', in_progress: 'In Progress', review: 'Review', done: 'Done' };
    return `<span class="badge badge--${s}">${labels[s] || s}</span>`;
  }

  // Avatar img
  function avatar(url, name, size = 32) {
    const src = url || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name || '?')}&backgroundColor=6366f1`;
    return `<img class="user-avatar" src="${src}" alt="${name || ''}" width="${size}" height="${size}" style="width:${size}px;height:${size}px" />`;
  }

  // Modal open/close
  function openModal(id) {
    document.getElementById('modal-overlay').classList.remove('hidden');
    document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
    document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
  }

  // Show page
  function showPage(id) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + id).classList.add('active');
    document.querySelectorAll('.nav-item').forEach(n => {
      n.classList.toggle('active', n.dataset.page === id);
    });
  }

  // Set loading in container
  function setLoading(el) {
    el.innerHTML = '<div class="loading"><div class="spinner"></div> Loading…</div>';
  }

  function setEmpty(el, msg = 'Nothing here yet') {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">◎</div>${msg}</div>`;
  }

  // Action labels for activity
  function actionLabel(action) {
    const map = {
      task_created: 'created task',
      task_status_changed: 'updated status on',
      project_created: 'created project',
      project_updated: 'updated project',
      member_added: 'added member to',
      comment_added: 'commented on',
    };
    return map[action] || action;
  }

  return { toast, fmtDate, isOverdue, relativeTime, priorityBadge, statusBadge, avatar, openModal, closeModal, showPage, setLoading, setEmpty, actionLabel };
})();
