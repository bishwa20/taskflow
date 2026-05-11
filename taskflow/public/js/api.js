/* ===== API CLIENT ===== */
const API = (() => {
  const BASE = '/api';

  function getToken() { return localStorage.getItem('tf_token'); }
  function setToken(t) { localStorage.setItem('tf_token', t); }
  function removeToken() { localStorage.removeItem('tf_token'); }

  async function req(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const opts = { method, headers };
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(BASE + path, opts);
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  return {
    getToken, setToken, removeToken,
    get: (path) => req('GET', path),
    post: (path, body) => req('POST', path, body),
    put: (path, body) => req('PUT', path, body),
    delete: (path) => req('DELETE', path),

    // Auth
    login: (email, password) => req('POST', '/auth/login', { email, password }),
    signup: (name, email, password, role) => req('POST', '/auth/signup', { name, email, password, role }),
    me: () => req('GET', '/auth/me'),

    // Dashboard
    dashboard: () => req('GET', '/dashboard'),

    // Projects
    getProjects: () => req('GET', '/projects'),
    getProject: (id) => req('GET', `/projects/${id}`),
    createProject: (data) => req('POST', '/projects', data),
    updateProject: (id, data) => req('PUT', `/projects/${id}`, data),
    deleteProject: (id) => req('DELETE', `/projects/${id}`),
    addMember: (projectId, email, role) => req('POST', `/projects/${projectId}/members`, { email, role }),
    removeMember: (projectId, userId) => req('DELETE', `/projects/${projectId}/members/${userId}`),
    getActivity: (projectId) => req('GET', `/projects/${projectId}/activity`),

    // Tasks
    getTasks: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return req('GET', `/tasks${q ? '?' + q : ''}`);
    },
    getTask: (id) => req('GET', `/tasks/${id}`),
    createTask: (data) => req('POST', '/tasks', data),
    updateTask: (id, data) => req('PUT', `/tasks/${id}`, data),
    deleteTask: (id) => req('DELETE', `/tasks/${id}`),
    addComment: (taskId, content) => req('POST', `/tasks/${taskId}/comments`, { content }),

    // Users
    getUsers: () => req('GET', '/users'),
    updateUserRole: (id, role) => req('PUT', `/users/${id}/role`, { role }),
    deleteUser: (id) => req('DELETE', `/users/${id}`),
  };
})();
