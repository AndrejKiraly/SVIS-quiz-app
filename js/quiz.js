/**
 * Quiz Logic Module
 * Handles quiz state, shuffling, answer validation
 */

// Quiz state
const quizState = {
    questions: [],
    currentQuestionIndex: 0,
    userAnswers: {},
    feedbackShown: {}, // Track which questions have shown feedback
    startTime: null,
    endTime: null
};

/**
 * Fisher-Yates shuffle algorithm
 * Randomly shuffles array in place
 */
function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

/**
 * Shuffle answer options while maintaining correct answer tracking
 * Returns object with shuffled options and mapping to original indices
 */
function shuffleOptions(question) {
    const options = [...question.options];
    const shuffled = shuffleArray(options);

    return {
        ...question,
        options: shuffled,
        originalOptions: [...question.options]
    };
}

/**
 * Extract answer identifier from option
 * Can handle both object format {originalLetter, text} and string format "a) text"
 * Returns the ORIGINAL letter from CSV
 */
function extractAnswerIdentifier(option) {
    // If option is an object with originalLetter, return it
    if (typeof option === 'object' && option.originalLetter) {
        return option.originalLetter.toLowerCase();
    }

    // Fallback: if it's a string, try to extract letter
    if (typeof option === 'string') {
        const match = option.match(/^([a-d])\)?/i);
        if (match) {
            return match[1].toLowerCase();
        }
        return option.toLowerCase().trim();
    }

    return '';
}

/**
 * Parse correct answer string into array of identifiers
 * Handles formats like: "a)", "a), b)", "A,C", "a, b", etc.
 */
function parseCorrectAnswers(correctAnswer) {
    if (!correctAnswer) return [];

    // Extract all letter identifiers (a-d, case insensitive)
    const matches = correctAnswer.match(/[a-d]/gi);
    if (matches) {
        return matches.map(m => m.toLowerCase());
    }

    return [];
}

/**
 * Check if user's answer is correct
 * @param {Array|String} userAnswer - Selected option(s)
 * @param {String} correctAnswer - Correct answer from question data
 * @param {Array} options - Array of option texts
 */
function isAnswerCorrect(userAnswer, correctAnswer, options) {
    // Parse correct answers
    const correctIdentifiers = parseCorrectAnswers(correctAnswer);

    // Convert user answer to array if it's a string
    const userAnswers = Array.isArray(userAnswer) ? userAnswer : [userAnswer];

    // Extract identifiers from user's selected options
    const userIdentifiers = userAnswers.map(ans => extractAnswerIdentifier(ans)).sort();
    const sortedCorrect = correctIdentifiers.sort();

    // Compare arrays
    if (userIdentifiers.length !== sortedCorrect.length) {
        return false;
    }

    return userIdentifiers.every((id, index) => id === sortedCorrect[index]);
}

/**
 * Initialize quiz with questions
 * Shuffles questions and their options
 */
function initializeQuiz(questions) {
    // Shuffle questions
    const shuffledQuestions = shuffleArray(questions);

    // Shuffle options for each question
    quizState.questions = shuffledQuestions.map(q => shuffleOptions(q));
    quizState.currentQuestionIndex = 0;
    quizState.userAnswers = {};
    quizState.startTime = new Date();
    quizState.endTime = null;

    console.log(`Quiz initialized with ${quizState.questions.length} questions`);
    return quizState.questions;
}

/**
 * Get current question
 */
function getCurrentQuestion() {
    return quizState.questions[quizState.currentQuestionIndex];
}

/**
 * Get total number of questions
 */
function getTotalQuestions() {
    return quizState.questions.length;
}

/**
 * Get current question index (0-based)
 */
function getCurrentQuestionIndex() {
    return quizState.currentQuestionIndex;
}

/**
 * Move to next question
 */
function goToNextQuestion() {
    if (quizState.currentQuestionIndex < quizState.questions.length - 1) {
        quizState.currentQuestionIndex++;
        return true;
    }
    return false;
}

/**
 * Move to previous question
 */
function goToPreviousQuestion() {
    if (quizState.currentQuestionIndex > 0) {
        quizState.currentQuestionIndex--;
        return true;
    }
    return false;
}

/**
 * Check if current question is the first
 */
function isFirstQuestion() {
    return quizState.currentQuestionIndex === 0;
}

/**
 * Check if current question is the last
 */
function isLastQuestion() {
    return quizState.currentQuestionIndex === quizState.questions.length - 1;
}

/**
 * Save user's answer for current question
 */
function saveAnswer(answer) {
    const questionIndex = quizState.currentQuestionIndex;
    quizState.userAnswers[questionIndex] = answer;
}

/**
 * Get user's answer for current question
 */
function getUserAnswer(questionIndex = null) {
    const index = questionIndex !== null ? questionIndex : quizState.currentQuestionIndex;
    return quizState.userAnswers[index] || null;
}

/**
 * Calculate quiz results
 * Returns object with score data and wrong questions
 */
function calculateResults() {
    quizState.endTime = new Date();

    const results = {
        totalQuestions: quizState.questions.length,
        correctAnswers: 0,
        wrongAnswers: 0,
        wrongQuestions: [],
        percentage: 0,
        timeTaken: Math.floor((quizState.endTime - quizState.startTime) / 1000) // seconds
    };

    quizState.questions.forEach((question, index) => {
        const userAnswer = quizState.userAnswers[index];

        // If no answer provided, count as wrong
        if (!userAnswer) {
            results.wrongAnswers++;
            results.wrongQuestions.push({
                questionIndex: index,
                question: question.question,
                userAnswer: null,
                correctAnswer: question.correctAnswer,
                options: question.options
            });
            return;
        }

        const isCorrect = isAnswerCorrect(userAnswer, question.correctAnswer, question.options);

        if (isCorrect) {
            results.correctAnswers++;
        } else {
            results.wrongAnswers++;

            // Format user answer to show text only
            let formattedUserAnswer;
            if (Array.isArray(userAnswer)) {
                formattedUserAnswer = userAnswer.map(ans => {
                    return typeof ans === 'object' ? ans.text : ans;
                }).join(', ');
            } else {
                formattedUserAnswer = typeof userAnswer === 'object' ? userAnswer.text : userAnswer;
            }

            results.wrongQuestions.push({
                questionIndex: index,
                question: question.question,
                userAnswer: formattedUserAnswer,
                correctAnswer: question.correctAnswer,
                options: question.options
            });
        }
    });

    results.percentage = Math.round((results.correctAnswers / results.totalQuestions) * 100);

    return results;
}

/**
 * Check if feedback has been shown for current question
 */
function isFeedbackShown(questionIndex = null) {
    const index = questionIndex !== null ? questionIndex : quizState.currentQuestionIndex;
    return quizState.feedbackShown[index] === true;
}

/**
 * Mark feedback as shown for current question
 */
function markFeedbackShown() {
    quizState.feedbackShown[quizState.currentQuestionIndex] = true;
}

/**
 * Reset quiz state
 */
function resetQuiz() {
    quizState.currentQuestionIndex = 0;
    quizState.userAnswers = {};
    quizState.feedbackShown = {};
    quizState.startTime = null;
    quizState.endTime = null;
}

/**
 * Get progress percentage
 */
function getProgressPercentage() {
    if (quizState.questions.length === 0) return 0;
    return Math.round(((quizState.currentQuestionIndex + 1) / quizState.questions.length) * 100);
}
