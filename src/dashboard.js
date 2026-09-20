import { apiListBuilds } from './api.js';
import { requireAuthed, startActivityWatcher, logout } from './auth.js';

const COMPUTER_IMAGE = '/assets/pcdashboardimage.webp';
const computersContainer = document.getElementById('computersContainer');
const profileCircle = document.getElementById('profileCircle');
const logoutBtn = document.getElementById('logoutBtn');
const createBtn = document.getElementById('createBtn');
let currentUser = null;

document.addEventListener('DOMContentLoaded', async () => {
    const auth = await requireAuthed();
    if (!auth) return; // redirected to login

    currentUser = auth.user;
    startActivityWatcher();

    // Render avatar initial
    const initial = (currentUser.email || 'U').charAt(0).toUpperCase();
    profileCircle.innerHTML = `<span aria-label="User profile">${initial}</span>`;

    await loadSavedComputers();
});

async function loadSavedComputers() {
    try {
        const computers = await apiListBuilds();
        if (!computers.length) {
            showEmptyState();
            return;
        }
        computersContainer.innerHTML = '';
        computers.forEach(computer => computersContainer.appendChild(createComputerCard(computer)));
    } catch (error) {
        console.error('Error loading computers:', error);
        showEmptyState('Could not load saved computers. Check your Supabase RLS policies.');
    }
}

function createComputerCard(computer) {
    const card = document.createElement('div');
    card.className = 'computer-card';
    const displayName = computer.name || computer.prompt || 'Custom PC';

    card.innerHTML = `
        <img src="${COMPUTER_IMAGE}" alt="${escapeHtml(displayName)}" class="computer-image" />
        <div class="computer-name">${escapeHtml(displayName)}</div>
        <button class="edit-btn" type="button">VIEW SPECS</button>
    `;

    card.querySelector('.edit-btn').addEventListener('click', () => {
        sessionStorage.setItem('viewComputer', JSON.stringify(computer));
        window.location.href = '/specs.html?v=2';
    });
    return card;
}

function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[ch]));
}

function showEmptyState(message = 'Create your first computer build to get started') {
    computersContainer.innerHTML = `
        <div style="grid-column: 1 / -1; width: 100%;">
            <div class="empty-state">
                <div class="empty-state-icon"><i class="fas fa-inbox"></i></div>
                <div class="empty-state-text">No Computers Yet</div>
                <div class="empty-state-subtext">${escapeHtml(message)}</div>
            </div>
        </div>
    `;
}

logoutBtn.addEventListener('click', async () => {
    logoutBtn.disabled = true;
    await logout();
});

profileCircle.addEventListener('click', () => {
    alert(currentUser?.email || 'Signed-in user');
});

createBtn.addEventListener('click', () => {
    window.location.href = '/tutorial.html';
});
