import { requireAuthed, startActivityWatcher } from './auth.js';

// IMPORTANT: These 3D assets stay fixed. Groq generates only the component names/spec text.
const COMPONENTS = [
    { key: 'motherboard', label: 'MOTHERBOARD', icon: 'fa-microchip', model: '/assets/motherboard.glb' },
    { key: 'cpu',         label: 'CPU',         icon: 'fa-microchip', model: '/assets/processor.glb' },
    { key: 'ram',         label: 'RAM',         icon: 'fa-memory',    model: '/assets/ram.glb' },
    { key: 'storage',     label: 'STORAGE',     icon: 'fa-hdd',       model: '/assets/drive.glb' },
    { key: 'graphics',    label: 'GRAPHICS',    icon: 'fa-tv',        model: '/assets/processor.glb' },
    { key: 'power',       label: 'POWER',       icon: 'fa-bolt',      model: '/assets/psu.glb' },
    { key: 'cooling',     label: 'COOLING',     icon: 'fa-fan',       model: '/assets/cpucooler.glb' },
    { key: 'case',        label: 'CASE',        icon: 'fa-box',       model: '/assets/pccase.glb' },
    { key: 'optical',     label: 'OPTICAL',     icon: 'fa-compact-disc', model: '/assets/dvd.glb' },
    { key: 'fans',        label: 'FANS',        icon: 'fa-fan',       model: '/assets/cpucooler.glb' },
    { key: 'monitor',     label: 'MONITOR',     icon: 'fa-display',   model: '/assets/monitor.glb' },
    { key: 'keyboard',    label: 'KEYBOARD',    icon: 'fa-keyboard',  model: '/assets/keyboard.glb' },
    { key: 'mouse',       label: 'MOUSE',       icon: 'fa-mouse',     model: '/assets/mouse.glb' },
    { key: 'audio',       label: 'AUDIO',       icon: 'fa-headphones', model: '/assets/speakers.glb' },
    { key: 'wifi',        label: 'WIFI',        icon: 'fa-wifi',      model: '/assets/router.glb' },
];

const fallbackComponents = COMPONENTS.map(() => '—');

// The catalog is fixed in code: Groq generates only the 15 spec NAMES,
// the 15 GLB models below never change.
async function getCatalog() {
    return COMPONENTS;
}

function getIncomingData() {
    const viewData = sessionStorage.getItem('viewComputer');
    if (viewData) return { saved: JSON.parse(viewData), source: 'saved' };
    const compStr = sessionStorage.getItem('pcComponents');
    if (compStr) return { saved: { components: JSON.parse(compStr), prompt: sessionStorage.getItem('pcPrompt') || '' }, source: 'generated' };
    return null;
}

document.addEventListener('DOMContentLoaded', async () => {
    // TEMPORARY diagnostic banner: proves/denies WebGL on the actual device.
    // Remove once models render.
    try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) {
            const banner = document.createElement('div');
            banner.style.cssText = 'background:#b00020;color:#fff;padding:10px;text-align:center;font-weight:700';
            banner.textContent = 'DIAG: this browser has NO WebGL2 — 3D cannot render here. Try Chrome/Edge.';
            document.body.prepend(banner);
        }
    } catch {}
    // Only logged-in users may view specs.
    const auth = await requireAuthed();
    if (!auth) return; // redirected to login
    startActivityWatcher();

    let incoming;
    try { incoming = getIncomingData(); } catch (error) { console.error(error); incoming = null; }
    if (!incoming) { window.location.href = '/tutorial.html'; return; }

    const components = Array.isArray(incoming.saved.components) && incoming.saved.components.length === 15
        ? incoming.saved.components : fallbackComponents;
    const prompt = incoming.saved.prompt || '';
    sessionStorage.removeItem('viewComputer');

    const catalog = await getCatalog();
    const specsGrid = document.getElementById('specsGrid');
    specsGrid.innerHTML = '';

    catalog.forEach((item, index) => {
        const card = document.createElement('article');
        card.className = 'spec-card';
        const modelPath = item.model || COMPONENTS[index]?.model || '';
        card.innerHTML = `
            <div class="model-wrap" aria-label="3D ${escapeHtml(item.label)} model">
                <model-viewer
                    class="spec-model"
                    src="${escapeHtml(modelPath)}"
                    alt="3D model of ${escapeHtml(item.label)}"
                    camera-controls
                    auto-rotate
                    shadow-intensity="0.6"
                    exposure="1">
                </model-viewer>
                <div class="model-fallback" hidden>
                    <i class="fas ${escapeHtml(item.icon)}"></i>
                    <span>Model unavailable</span>
                </div>
            </div>
            <i class="fas ${escapeHtml(item.icon)}"></i>
            <div class="spec-label">${escapeHtml(item.label)}</div>
            <div class="spec-value">${escapeHtml(components[index] || '—')}</div>
        `;
        specsGrid.appendChild(card);

        const viewer = card.querySelector('model-viewer');
        const fallback = card.querySelector('.model-fallback');

        // Frame the model once it loads: ask model-viewer to fit the whole
        // model in view (handles any GLB scale, nothing cropped).
        viewer.addEventListener('load', () => {
            try {
                if (typeof viewer.updateFraming === 'function') viewer.updateFraming();
                viewer.jumpCameraToGoal();
            } catch (e) {
                console.debug('Camera framing fallback:', e);
            }
        }, { once: true });

        // On error, retry once after a short delay, then reveal a fallback panel.
        // The fallback prints the REAL error (type + message) on screen so a
        // screenshot alone diagnoses the failure — no console digging needed.
        let retried = false;
        viewer.addEventListener('error', (e) => {
            const detail = (e && e.detail) || {};
            const msg = `Error: ${detail.type || 'unknown'} ${((detail.sourceError && detail.sourceError.message) || '').slice(0, 120)}`.trim();
            console.error('3D model failed to load:', viewer.src, detail);
            if (!retried) {
                retried = true;
                // Force model-viewer to re-fetch by toggling the src.
                const src = viewer.getAttribute('src');
                viewer.removeAttribute('src');
                setTimeout(() => { viewer.setAttribute('src', `${src}?retry=${Date.now()}`); }, 250);
            } else {
                viewer.style.display = 'none';
                if (fallback) {
                    fallback.hidden = false;
                    const label = fallback.querySelector('span');
                    if (label) label.textContent = msg;
                }
            }
        });
    });

    window.currentComponents = components;
    window.currentPrompt = prompt;

    document.getElementById('buyBtn').addEventListener('click', () => {
        sessionStorage.setItem('compareComponents', JSON.stringify(components));
        window.location.href = '/compare.html';
    });
    document.getElementById('retryBtn').addEventListener('click', () => {
        sessionStorage.removeItem('pcComponents');
        sessionStorage.removeItem('pcPrompt');
        window.location.href = '/tutorial.html';
    });
    document.getElementById('saveBtn').addEventListener('click', () => {
        sessionStorage.setItem('saveComponents', JSON.stringify(components));
        sessionStorage.setItem('savePrompt', prompt);
        window.location.href = '/save.html';
    });
});

function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[ch]));
}
