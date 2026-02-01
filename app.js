// ========= CONFIG =========
const API_BASE_URL = 'http://127.0.0.1:5550';

// ========= STATE =========
let token = localStorage.getItem('token') || null;
let editingId = null;

// ========= DOM =========
const authSection = document.getElementById('authSection');
const appSection = document.getElementById('appSection');

const messageEl = document.getElementById('message');

const logoutBtn = document.getElementById('logoutBtn');

const registerForm = document.getElementById('registerForm');
const registerEmail = document.getElementById('registerEmail');
const registerPassword = document.getElementById('registerPassword');

const loginForm = document.getElementById('loginForm');
const loginEmail = document.getElementById('loginEmail');
const loginPassword = document.getElementById('loginPassword');

const contactForm = document.getElementById('contactForm');
const contactId = document.getElementById('contactId');
const contactName = document.getElementById('contactName');
const contactEmail = document.getElementById('contactEmail');
const contactPhone = document.getElementById('contactPhone');
const contactNotes = document.getElementById('contactNotes');

const formTitle = document.getElementById('formTitle');
const cancelEditBtn = document.getElementById('cancelEditBtn');

const contactsList = document.getElementById('contactsList');

// ========= HELPERS =========
function showMessage(text, type = 'success') {
  messageEl.textContent = text;
  messageEl.className = `message ${type}`;
  messageEl.classList.remove('hidden');

  // auto-hide after a bit
  setTimeout(() => {
    messageEl.classList.add('hidden');
  }, 3000);
}

function setToken(newToken) {
  token = newToken;
  if (token) localStorage.setItem('token', token);
  else localStorage.removeItem('token');
}

function updateUIForAuth() {
  const isLoggedIn = Boolean(token);

  authSection.classList.toggle('hidden', isLoggedIn);
  appSection.classList.toggle('hidden', !isLoggedIn);
  logoutBtn.classList.toggle('hidden', !isLoggedIn);
}

async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    const message = data?.message || `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data;
}

// ========= AUTH =========
registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  try {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { email: registerEmail.value, password: registerPassword.value },
    });

    setToken(data.token);
    showMessage('Registered and logged in!');
    updateUIForAuth();
    await loadContacts();
    registerForm.reset();
  } catch (err) {
    showMessage(err.message, 'error');
  }
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  try {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email: loginEmail.value, password: loginPassword.value },
    });

    setToken(data.token);
    showMessage('Logged in successfully!');
    updateUIForAuth();
    await loadContacts();
    loginForm.reset();
  } catch (err) {
    showMessage(err.message, 'error');
  }
});

logoutBtn.addEventListener('click', () => {
  setToken(null);
  editingId = null;
  contactForm.reset();
  contactsList.innerHTML = '';
  updateUIForAuth();
  showMessage('Logged out.');
});

// ========= CONTACTS =========
function enterEditMode(contact) {
  editingId = contact._id;
  contactId.value = contact._id;

  contactName.value = contact.name || '';
  contactEmail.value = contact.email || '';
  contactPhone.value = contact.phone || '';
  contactNotes.value = contact.notes || '';

  formTitle.textContent = 'Edit Contact';
  cancelEditBtn.classList.remove('hidden');
}

function exitEditMode() {
  editingId = null;
  contactId.value = '';
  contactForm.reset();

  formTitle.textContent = 'Create Contact';
  cancelEditBtn.classList.add('hidden');
}

cancelEditBtn.addEventListener('click', () => {
  exitEditMode();
});

contactForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const payload = {
    name: contactName.value,
    email: contactEmail.value || undefined,
    phone: contactPhone.value || undefined,
    notes: contactNotes.value || undefined,
  };

  try {
    if (editingId) {
      await apiRequest(`/api/contacts/${editingId}`, {
        method: 'PUT',
        body: payload,
      });
      showMessage('Contact updated!');
    } else {
      await apiRequest('/api/contacts', {
        method: 'POST',
        body: payload,
      });
      showMessage('Contact created!');
    }

    exitEditMode();
    await loadContacts();
  } catch (err) {
    showMessage(err.message, 'error');
  }
});

async function deleteContact(id) {
  try {
    await apiRequest(`/api/contacts/${id}`, { method: 'DELETE' });
    showMessage('Contact deleted!');
    await loadContacts();
  } catch (err) {
    showMessage(err.message, 'error');
  }
}

function renderContacts(contacts) {
  if (!contacts || contacts.length === 0) {
    contactsList.innerHTML = `<p class="contact-meta">No contacts yet. Create your first one above.</p>`;
    return;
  }

  contactsList.innerHTML = contacts
    .map((c) => {
      const metaParts = [];
      if (c.email) metaParts.push(`Email: ${c.email}`);
      if (c.phone) metaParts.push(`Phone: ${c.phone}`);
      if (c.notes) metaParts.push(`Notes: ${c.notes}`);

      return `
        <div class="contact-item">
          <div>
            <div><strong>${c.name}</strong></div>
            <div class="contact-meta">${metaParts.join(' • ') || '—'}</div>
          </div>
          <div class="contact-actions">
            <button class="small-btn" data-action="edit" data-id="${c._id}">Edit</button>
            <button class="small-btn" data-action="delete" data-id="${c._id}">Delete</button>
          </div>
        </div>
      `;
    })
    .join('');

  // Attach event handlers (event delegation)
  contactsList.querySelectorAll('button[data-action="edit"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const contact = contacts.find((x) => x._id === id);
      if (contact) enterEditMode(contact);
    });
  });

  contactsList.querySelectorAll('button[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      deleteContact(id);
    });
  });
}

async function loadContacts() {
  const data = await apiRequest('/api/contacts');
  renderContacts(data.contacts);
}

// ========= INIT =========
(async function init() {
  updateUIForAuth();

  if (token) {
    try {
      await loadContacts();
    } catch (err) {
      // Token might be expired/invalid
      setToken(null);
      updateUIForAuth();
      showMessage('Session expired. Please log in again.', 'error');
    }
  }
})();
