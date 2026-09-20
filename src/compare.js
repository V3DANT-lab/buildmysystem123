import { apiListBuilds } from './api.js';
import { requireAuthed, startActivityWatcher } from './auth.js';

// Real side-by-side comparison: Build A (default = current specs from
// sessionStorage) vs Build B (any of the user's saved builds).
// Differing component rows are highlighted.

const FALLBACK_LABELS = [
    'MOTHERBOARD', 'CPU', 'RAM', 'STORAGE', 'GRAPHICS', 'POWER', 'COOLING',
    'CASE', 'OPTICAL', 'FANS', 'MONITOR', 'KEYBOARD', 'MOUSE', 'AUDIO', 'WIFI',
];

// Fixed 15-slot catalog (same order as specs.js). Groq only names specs.
async function getLabels() {
    return FALLBACK_LABELS;
}

function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]));
}

function asBuild(name, components, prompt) {
    const arr = Array.isArray(components) && components.length === 15
        ? components.map(v => String(v ?? '—'))
        : Array(15).fill('—');
    return { name, components: arr, prompt: prompt || '' };
}

document.addEventListener('DOMContentLoaded', async () => {
    const auth = await requireAuthed();
    if (!auth) return;
    startActivityWatcher();

    const buildASelect = document.getElementById('buildA');
    const buildBSelect = document.getElementById('buildB');
    const cmpTable = document.getElementById('cmpTable');
    const cmpBody = document.getElementById('cmpBody');
    const emptyMsg = document.getElementById('emptyMsg');
    const headA = document.getElementById('headA');
    const headB = document.getElementById('headB');

    const labels = await getLabels();

    // Candidate builds: current session build first, then saved builds.
    const options = [];
    try {
        const cur = JSON.parse(sessionStorage.getItem('compareComponents') || 'null');
        if (Array.isArray(cur) && cur.length === 15) {
            options.push(asBuild('Current specs', cur, sessionStorage.getItem('pcPrompt') || ''));
        }
    } catch {}
    let saved = [];
    try {
        saved = await apiListBuilds();
    } catch (e) {
        console.error('Could not load saved builds:', e);
    }
    saved.forEach(c => options.push(asBuild(c.name || 'Custom PC', c.components, c.prompt)));

    if (options.length === 0) {
        emptyMsg.textContent = 'No builds to compare yet. Generate a PC from the tutorial first.';
        return;
    }

    options.forEach((b, i) => {
        buildASelect.add(new Option(b.name, i));
        buildBSelect.add(new Option(b.name, i));
    });
    buildASelect.value = '0';
    buildBSelect.value = options.length > 1 ? '1' : '0';

    function render() {
        const a = options[Number(buildASelect.value)];
        const b = options[Number(buildBSelect.value)];
        headA.textContent = a.name.toUpperCase();
        headB.textContent = b.name.toUpperCase();
        cmpBody.innerHTML = '';
        labels.forEach((label, i) => {
            const va = (a.components[i] || '—').trim();
            const vb = (b.components[i] || '—').trim();
            const diff = va.toLowerCase() !== vb.toLowerCase();
            const tr = document.createElement('tr');
            if (diff) tr.className = 'diff';
            tr.innerHTML = `<td class="slot">${escapeHtml(label)}</td>`
                + `<td>${escapeHtml(va)}</td><td>${escapeHtml(vb)}</td>`
                + `<td class="diff-tag">${diff ? '≠ differs' : ''}</td>`;
            cmpBody.appendChild(tr);
        });
        emptyMsg.style.display = 'none';
        cmpTable.hidden = false;
    }

    buildASelect.addEventListener('change', render);
    buildBSelect.addEventListener('change', render);
    render();

    document.getElementById('backBtn').addEventListener('click', () => {
        window.location.href = '/specs.html?v=2';
    });
    document.getElementById('shopBtn').addEventListener('click', () => {
        const a = options[Number(buildASelect.value)];
        const query = encodeURIComponent(a.components.filter(v => v && v !== '—').join(' '));
        window.open(`https://www.google.com/search?tbm=shop&q=${query || 'PC components'}`, '_blank', 'noopener,noreferrer');
    });
});
