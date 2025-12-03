/**
 * Data Module - Loads quiz questions from JSON file
 */

/**
 * Fetch and load questions from JSON file
 * @returns {Promise<Array>} Array of question objects
 */
export async function loadQuestions() {
    try {
        const response = await fetch('questions.json');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        console.log(`Loaded ${data.length} questions`);
        return data;
    } catch (error) {
        console.error('Error loading questions:', error);
        throw error;
    }
}
