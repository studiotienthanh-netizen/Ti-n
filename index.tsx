/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Modality } from "@google/genai";

// --- DOM Element References ---
const photoForm = document.getElementById('photo-form') as HTMLFormElement;
const photoInput = document.getElementById('photo-input') as HTMLInputElement;
const uploadArea = document.getElementById('upload-area') as HTMLDivElement;
const previewContainer = document.getElementById('preview-container') as HTMLDivElement;
const previewImage = document.getElementById('preview-image') as HTMLImageElement;
const generateButton = document.getElementById('generate-button') as HTMLButtonElement;
const loader = document.getElementById('loader') as HTMLDivElement;
const resultPlaceholder = document.getElementById('result-placeholder') as HTMLDivElement;
const resultDisplay = document.getElementById('result-display') as HTMLDivElement;
const resultImage = document.getElementById('result-image') as HTMLImageElement;
const errorMessage = document.getElementById('error-message') as HTMLDivElement;

// --- Application State ---
let uploadedFile: { mimeType: string, data: string } | null = null;

// --- Initialize the Gemini API ---
// IMPORTANT: Make sure the `API_KEY` environment variable is set.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const imageEditModel = 'gemini-2.5-flash-image-preview';

/**
 * Handles file selection, reads the file, and displays a preview.
 * @param file The file selected by the user.
 */
function handleFileSelect(file: File | null) {
    if (!file || !file.type.startsWith('image/')) {
        alert('Please select a valid image file.');
        return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
        const dataUrl = reader.result as string;
        previewImage.src = dataUrl;
        previewContainer.classList.remove('hidden');
        generateButton.disabled = false;

        // Store file data for API call
        const [header, base64Data] = dataUrl.split(',');
        const mimeType = header.match(/:(.*?);/)?.[1] || file.type;
        uploadedFile = { mimeType, data: base64Data };
    };
    reader.readAsDataURL(file);
}

/**
 * Handles the form submission to generate the ID photo.
 * @param event The form submission event.
 */
async function handleFormSubmit(event: Event) {
    event.preventDefault();
    if (!uploadedFile) {
        alert('Please upload an image first.');
        return;
    }

    // --- UI Updates: Show Loading State ---
    loader.classList.remove('hidden');
    resultPlaceholder.classList.add('hidden');
    resultDisplay.classList.add('hidden');
    errorMessage.classList.add('hidden');
    generateButton.disabled = true;

    try {
        // --- Get User Selections ---
        const formData = new FormData(photoForm);
        const clothing = formData.get('clothing') as string;
        const hair = formData.get('hair') as string;
        const background = formData.get('background') as string;

        // --- Construct the Prompt for Gemini ---
        let prompt = `Edit this portrait to create a professional ID photo. Ensure the person is centered and facing forward.`;
        if (clothing !== 'keep original') {
            prompt += ` Change the clothing to ${clothing}.`;
        }
        if (hair !== 'keep original') {
            prompt += ` Change the hairstyle to ${hair}.`;
        }
        prompt += ` The background must be a solid, uniform ${background} color. Remove any objects or textures from the background. The final image should be a high-quality, realistic photograph suitable for official use.`;

        // --- Call the Gemini API ---
        const response = await ai.models.generateContent({
            model: imageEditModel,
            contents: {
                parts: [
                    { inlineData: { data: uploadedFile.data, mimeType: uploadedFile.mimeType } },
                    { text: prompt },
                ],
            },
            config: {
                // The response must include both image and text.
                responseModalities: [Modality.IMAGE, Modality.TEXT],
            },
        });

        // --- Process the Response ---
        const imagePart = response.candidates?.[0]?.content.parts.find(part => part.inlineData);

        if (imagePart?.inlineData) {
            const { data, mimeType } = imagePart.inlineData;
            resultImage.src = `data:${mimeType};base64,${data}`;
            resultDisplay.classList.remove('hidden');
        } else {
            throw new Error('No image was generated. The model may have refused the request.');
        }

    } catch (error) {
        console.error("Error generating image:", error);
        errorMessage.classList.remove('hidden');
    } finally {
        // --- UI Updates: Hide Loading State ---
        loader.classList.add('hidden');
        generateButton.disabled = false;
    }
}


// --- Event Listeners ---

// Handle file input changes
photoInput.addEventListener('change', () => handleFileSelect(photoInput.files?.[0] || null));

// Handle drag and drop
['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    uploadArea.addEventListener(eventName, e => {
        e.preventDefault();
        e.stopPropagation();
    }, false);
});
['dragenter', 'dragover'].forEach(eventName => {
    uploadArea.addEventListener(eventName, () => uploadArea.classList.add('highlight'), false);
});
['dragleave', 'drop'].forEach(eventName => {
    uploadArea.addEventListener(eventName, () => uploadArea.classList.remove('highlight'), false);
});
uploadArea.addEventListener('drop', (e: DragEvent) => {
    const file = e.dataTransfer?.files[0];
    if (file) {
        photoInput.files = e.dataTransfer.files; // Sync with the input
        handleFileSelect(file);
    }
}, false);

// Handle form submission
photoForm.addEventListener('submit', handleFormSubmit);
