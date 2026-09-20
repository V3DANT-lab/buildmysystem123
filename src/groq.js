// src/groq.js

import { getToken } from './api.js';

/**
 * Generate PC components using Groq API via Netlify Function
 * @param {string} prompt - The user's PC build description
 * @returns {Promise<string[]>} - Array of 15 component names
 */
export async function generatePCComponents(prompt) {
    // Validate input
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
        throw new Error('Please provide a valid PC build description.');
    }

    // Attach the session token — the function rejects anonymous calls.
    const token = getToken();
    if (!token) {
        throw new Error('Please log in and try again.');
    }

    try {
        const response = await fetch('/.netlify/functions/groq', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
                prompt: prompt.trim()
            }),
        });

        if (!response.ok) {
            let errorMessage = `Request failed (${response.status})`;
            try {
                const errorData = await response.json();
                errorMessage = errorData.error || errorMessage;
            } catch (e) {
                errorMessage = response.statusText || errorMessage;
            }
            throw new Error(errorMessage);
        }

        const data = await response.json();
        
        if (!data.components) {
            throw new Error('No components returned from the server');
        }

        if (!Array.isArray(data.components) || data.components.length !== 15) {
            throw new Error(`Expected 15 components, but received ${data.components?.length || 0}`);
        }

        return data.components;
        
    } catch (error) {
        if (import.meta.env.DEV) {
            console.error('Groq API Error:', error);
        }
        throw new Error(error.message || 'Failed to generate PC components. Please try again.');
    }
}