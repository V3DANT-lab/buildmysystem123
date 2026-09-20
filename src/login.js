import { apiLogin, apiSignup, apiMe, getToken, setToken } from './api.js';
import { validatePassword, isValidEmail } from './auth.js';

const POST_LOGIN = '/tutorial.html';

function showStatus(message, isError = true) {
  const status = document.getElementById('statusMessage');
  const text = typeof message === 'string' && message
    ? message
    : (message && typeof message.message === 'string' && message.message) ||
      'Something went wrong. Please try again.';
  status.textContent = text;
  status.style.color = isError ? '#b00020' : '#176b36';
}

document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('loginForm');
  const nameInput = document.getElementById('nameInput');
  const emailInput = document.getElementById('emailInput');
  const passwordInput = document.getElementById('passwordInput');
  const submitBtn = document.getElementById('submitBtn');
  const toggleBtn = document.getElementById('toggleModeBtn');
  const eyeBtn = document.getElementById('eyeBtn');
  const status = document.getElementById('statusMessage');
  const title = document.getElementById('loginTitle');

  let mode = 'login';

  const params = new URLSearchParams(window.location.search);
  const reason = params.get('reason');
  if (reason === 'idle') showStatus('Your session expired due to inactivity. Please sign in again.');

  // Already logged in? Skip straight to the app.
  if (getToken()) {
    try {
      await apiMe();
      window.location.replace(POST_LOGIN);
      return;
    } catch {
      setToken(null);
    }
  }

  function renderMode(clearStatus = true) {
    const signup = mode === 'signup';
    title.textContent = signup ? 'CREATE YOUR ACCOUNT' : 'LOG IN TO CONTINUE';
    submitBtn.textContent = signup ? 'CREATE ACCOUNT' : 'LOG IN';
    toggleBtn.textContent = signup ? 'Already have an account? Log in' : 'New here? Create an account';
    nameInput.style.display = signup ? '' : 'none';
    nameInput.required = signup;
    if (clearStatus) status.textContent = '';
    passwordInput.placeholder = signup
      ? 'Password (12+ chars, upper/lower/digit/symbol)'
      : 'Password';
    passwordInput.minLength = signup ? 12 : 6;
    document.getElementById('eyeBtn').style.display = '';
  }

  toggleBtn.addEventListener('click', () => {
    mode = mode === 'login' ? 'signup' : 'login';
    renderMode();
  });

  // Eye toggle — show/hide password.
  eyeBtn.addEventListener('click', () => {
    const showing = passwordInput.type === 'text';
    passwordInput.type = showing ? 'password' : 'text';
    eyeBtn.textContent = showing ? '👁' : '🙈';
    eyeBtn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showStatus('', false);
    submitBtn.disabled = true;
    submitBtn.textContent = mode === 'signup' ? 'CREATING...' : 'LOGGING IN...';

    try {
      const email = emailInput.value.trim();
      const password = passwordInput.value;

      if (!isValidEmail(email)) {
        throw new Error('Please enter a valid email address.');
      }

      if (mode === 'signup') {
        const check = validatePassword(password);
        if (!check.ok) throw new Error(check.message);
        const name = nameInput.value.trim();
        const { token } = await apiSignup(name, email, password);
        if (!token) throw new Error('Account could not be created. Please try again.');
        setToken(token);
        window.location.replace(POST_LOGIN);
        return;
      }

      const { token } = await apiLogin(email, password);
      if (!token) throw new Error('Login failed. Please try again.');
      setToken(token);
      window.location.replace(POST_LOGIN);
    } catch (error) {
      console.error('Auth submit failed:', error);
      const raw = typeof error === 'string'
        ? error
        : (error && typeof error.message === 'string' && error.message) || '';
      showStatus(raw || 'Something went wrong. Please try again.');
    } finally {
      submitBtn.disabled = false;
      // Re-render WITHOUT clearing status (old bug wiped every message).
      renderMode(false);
    }
  });

  renderMode();
});
