/**
 * Data Module - Loads quiz questions from JSON file
 */

// This will be populated with questions from questions.json
let QUIZ_QUESTIONS = [];

/**
 * Fetch and load questions from JSON file
 */
async function loadQuestions() {
    try {
        const response = await fetch('questions.json');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        QUIZ_QUESTIONS = data;
        console.log(`Loaded ${QUIZ_QUESTIONS.length} questions`);
        return QUIZ_QUESTIONS;
    } catch (error) {
        console.error('Error loading questions:', error);
        throw error;
    }
}

/**
 * Get all questions
 */
function getQuestions() {
    return QUIZ_QUESTIONS;
}
