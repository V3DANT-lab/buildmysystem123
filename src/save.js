import { apiSaveBuild } from './api.js';
import { requireAuthed, startActivityWatcher } from './auth.js';

document.addEventListener('DOMContentLoaded', async () => {
    const auth = await requireAuthed();
    if (!auth) return;
    const user = auth.user;
    startActivityWatcher();

    const compStr = sessionStorage.getItem('saveComponents');
    const prompt = sessionStorage.getItem('savePrompt') || '';
    if (!compStr) {
        window.location.href = '/tutorial.html';
        return;
    }
    let components;
    try { components = JSON.parse(compStr); } catch {
        alert('The PC configuration is invalid. Please generate it again.');
        window.location.href = '/tutorial.html';
        return;
    }
    if (!Array.isArray(components) || components.length !== 15) {
        alert('The PC configuration is incomplete. Please generate it again.');
        window.location.href = '/tutorial.html';
        return;
    }

    const nameInput = document.getElementById('nameInput');
    const descInput = document.getElementById('descInput');
    const saveBtn = document.getElementById('saveBtn');
    const backBtn = document.getElementById('backBtn');

    if (prompt) nameInput.placeholder = `PC: ${prompt.slice(0, 30)}...`;

    saveBtn.addEventListener('click', async () => {
        const name = nameInput.value.trim() || `PC ${new Date().toLocaleDateString()}`;
        const description = descInput.value.trim();
        const computerData = {
            user_id: user.id,
            name,
            description,
            prompt,
            components,
        };

        try {
            saveBtn.textContent = 'SAVING...';
            saveBtn.disabled = true;
            await apiSaveBuild(computerData);
            sessionStorage.removeItem('saveComponents');
            sessionStorage.removeItem('savePrompt');
            window.location.href = '/dashboard.html';
        } catch (error) {
            console.error('Save error:', error);
            alert(error.message || 'Failed to save PC. Please try again.');
            saveBtn.textContent = 'SAVE THIS PC';
            saveBtn.disabled = false;
        }
    });

    backBtn.addEventListener('click', () => window.location.href = '/specs.html?v=2');
});
