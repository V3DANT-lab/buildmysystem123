import { generatePCComponents } from './groq.js';
import { requireAuthed, startActivityWatcher, logout } from './auth.js';

document.addEventListener('DOMContentLoaded', async () => {
    const auth = await requireAuthed();
    if (!auth) return;
    startActivityWatcher();

    // Profile menu: initial + Dashboard / Log out options.
    const profileCircle = document.getElementById('profileCircle');
    const profileMenu = document.getElementById('profileMenu');
    const profileEmail = document.getElementById('profileEmail');
    if (profileCircle && profileMenu) {
        profileCircle.textContent = (auth.user.email || 'U').charAt(0).toUpperCase();
        if (profileEmail) profileEmail.textContent = auth.user.email || '';
        profileCircle.addEventListener('click', (e) => {
            e.stopPropagation();
            profileMenu.hidden = !profileMenu.hidden;
        });
        document.addEventListener('click', () => { profileMenu.hidden = true; });
        document.getElementById('menuDashboard')?.addEventListener('click', () => {
            window.location.href = '/dashboard.html';
        });
        document.getElementById('menuLogout')?.addEventListener('click', async () => {
            await logout();
        });
    }

    const promptInput = document.getElementById('promptInput');
    const generateBtn = document.getElementById('generateBtn');
    const categoryBtns = document.querySelectorAll('.category-btn');

    const categoryPrompts = {
        'GAMING': 'Build a high-performance gaming PC for AAA titles at 1440p',
        'VIDEO EDITING': 'Build a powerful video editing workstation for 4K/8K editing',
        'EDUCATION': 'Build a budget-friendly PC for students, programming, and general use',
        'PERSONAL': 'Build a versatile PC for everyday tasks, browsing, and light work',
        'PHOTO EDITING': 'Build a color-accurate PC for professional photo editing',
        'CREATIVE': 'Build a creative workstation for 3D modeling, animation, and graphic design'
    };

    categoryBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const cat = btn.textContent.trim().toUpperCase();
            if (categoryPrompts[cat]) {
                promptInput.value = categoryPrompts[cat];
                generatePC();
            }
        });
    });

    async function generatePC() {
        const prompt = promptInput.value.trim();
        if (!prompt) {
            alert('Please describe your PC needs.');
            return;
        }
        if (prompt.length > 1000) {
            alert('Please keep your description under 1000 characters.');
            return;
        }
        generateBtn.textContent = 'GENERATING...';
        generateBtn.disabled = true;
        try {
            const components = await generatePCComponents(prompt);
            if (!Array.isArray(components) || components.length !== 15) {
                throw new Error('Server returned an invalid component list.');
            }
            sessionStorage.setItem('pcComponents', JSON.stringify(components));
            sessionStorage.setItem('pcPrompt', prompt);
            window.location.href = '/specs.html?v=2';
        } catch (error) {
            console.error('Generation error:', error);
            alert(error.message || 'Failed to generate PC specs. Please try again.');
            generateBtn.textContent = 'GENERATE PC';
            generateBtn.disabled = false;
        }
    }

    generateBtn.addEventListener('click', generatePC);
    promptInput.addEventListener('keydown', e => {
        if (e.key === 'Enter' && e.ctrlKey) generatePC();
    });
});
