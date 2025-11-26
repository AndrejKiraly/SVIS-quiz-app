/**
 * App Module - UI Interactions and Event Handlers
 */

// DOM Elements
let elements = {};

/**
 * Initialize DOM element references
 */
function initializeElements() {
    elements = {
        quizContainer: document.getElementById('quiz-container'),
        resultsContainer: document.getElementById('results-container'),
        loadingSpinner: document.getElementById('loading-spinner'),
        questionText: document.getElementById('question-text'),
        optionsContainer: document.getElementById('options-container'),
        questionCounter: document.getElementById('question-counter'),
        progressBar: document.getElementById('progress-bar'),
        progressPercentage: document.getElementById('progress-percentage'),
        prevBtn: document.getElementById('prev-btn'),
        submitAnswerBtn: document.getElementById('submit-answer-btn'),
        nextBtn: document.getElementById('next-btn'),
        submitQuizBtn: document.getElementById('submit-quiz-btn'),
        restartBtn: document.getElementById('restart-btn'),
        totalQuestionsEl: document.getElementById('total-questions'),
        correctAnswersEl: document.getElementById('correct-answers'),
        wrongAnswersEl: document.getElementById('wrong-answers'),
        scorePercentageEl: document.getElementById('score-percentage'),
        wrongAnswersList: document.getElementById('wrong-answers-list'),
        wrongQuestionsContainer: document.getElementById('wrong-questions-container')
    };
}

/**
 * Show loading spinner
 */
function showLoading() {
    elements.loadingSpinner.style.display = 'block';
    elements.quizContainer.style.display = 'none';
    elements.resultsContainer.style.display = 'none';
}

/**
 * Hide loading spinner and show quiz
 */
function showQuiz() {
    elements.loadingSpinner.style.display = 'none';
    elements.quizContainer.style.display = 'block';
    elements.resultsContainer.style.display = 'none';
}

/**
 * Show results section
 */
function showResults() {
    elements.loadingSpinner.style.display = 'none';
    elements.quizContainer.style.display = 'none';
    elements.resultsContainer.style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

/**
 * Render current question
 */
function renderQuestion() {
    const question = getCurrentQuestion();
    if (!question) return;

    // Update question text
    elements.questionText.textContent = question.question;

    // Clear previous options
    elements.optionsContainer.innerHTML = '';

    // Check if feedback has been shown for this question
    const feedbackShown = isFeedbackShown();

    // Determine input type (radio or checkbox)
    const inputType = question.isMultipleChoice ? 'checkbox' : 'radio';
    const inputName = question.isMultipleChoice ? `question-${getCurrentQuestionIndex()}` : 'answer';

    // Get previously saved answer
    const savedAnswer = getUserAnswer();
    const savedAnswers = savedAnswer ? (Array.isArray(savedAnswer) ? savedAnswer : [savedAnswer]) : [];

    // Parse correct answers for feedback display
    const correctAnswerIds = feedbackShown ? parseCorrectAnswers(question.correctAnswer) : [];

    // Create option elements
    question.options.forEach((option, index) => {
        const optionId = `option-${index}`;

        // Get option text (handle both object and string format)
        const optionText = typeof option === 'object' ? option.text : option;

        // Check if this option was previously selected
        // Compare by originalLetter for objects, or by text for strings
        const isChecked = savedAnswers.some(savedAns => {
            if (typeof savedAns === 'object' && typeof option === 'object') {
                return savedAns.originalLetter === option.originalLetter;
            }
            return savedAns === option;
        });

        // Extract answer identifier for comparison (returns original letter)
        const optionIdentifier = extractAnswerIdentifier(option);
        const isCorrectAnswer = correctAnswerIds.includes(optionIdentifier);

        const optionDiv = document.createElement('div');
        let className = 'option-item';

        if (feedbackShown) {
            // Show feedback
            className += ' disabled';
            if (isCorrectAnswer) {
                className += ' correct';
            } else if (isChecked) {
                className += ' wrong';
            }
        } else if (isChecked) {
            className += ' selected';
        }

        optionDiv.className = className;

        const input = document.createElement('input');
        input.type = inputType;
        input.id = optionId;
        input.name = inputName;
        // Store the entire option object as JSON string, or the string itself
        input.value = typeof option === 'object' ? JSON.stringify(option) : option;
        input.checked = isChecked;
        input.disabled = feedbackShown;

        const label = document.createElement('label');
        label.htmlFor = optionId;

        // Display with position-based letter (a, b, c, d based on current position)
        const displayLetter = String.fromCharCode(97 + index); // a, b, c, d
        label.textContent = `${displayLetter}) ${optionText}`;

        // Add click event to the entire option div (only if feedback not shown)
        if (!feedbackShown) {
            optionDiv.addEventListener('click', (e) => {
                if (e.target !== input) {
                    input.click();
                }
            });

            // Add change event to input
            input.addEventListener('change', handleAnswerSelection);
        }

        optionDiv.appendChild(input);
        optionDiv.appendChild(label);
        elements.optionsContainer.appendChild(optionDiv);
    });

    // Update question counter and progress
    updateQuestionCounter();
    updateProgressBar();

    // Update navigation buttons
    updateNavigationButtons();
}

/**
 * Handle answer selection
 */
function handleAnswerSelection(event) {
    const question = getCurrentQuestion();
    const input = event.target;

    // Update visual selection
    const allOptions = elements.optionsContainer.querySelectorAll('.option-item');
    allOptions.forEach(opt => opt.classList.remove('selected'));

    if (question.isMultipleChoice) {
        // For checkboxes, get all checked values
        const checkedInputs = elements.optionsContainer.querySelectorAll('input:checked');
        const selectedAnswers = Array.from(checkedInputs).map(inp => {
            // Parse JSON string back to object, or return as is
            try {
                return JSON.parse(inp.value);
            } catch {
                return inp.value;
            }
        });
        saveAnswer(selectedAnswers);

        // Add selected class to checked options
        checkedInputs.forEach(inp => {
            inp.closest('.option-item').classList.add('selected');
        });
    } else {
        // For radio buttons, get single value
        let answerValue;
        try {
            answerValue = JSON.parse(input.value);
        } catch {
            answerValue = input.value;
        }
        saveAnswer(answerValue);

        // Add selected class to checked option
        input.closest('.option-item').classList.add('selected');
    }

    // Show submit answer button
    updateNavigationButtons();
}

/**
 * Update question counter display
 */
function updateQuestionCounter() {
    const current = getCurrentQuestionIndex() + 1;
    const total = getTotalQuestions();
    elements.questionCounter.textContent = `Otázka ${current} z ${total}`;
}

/**
 * Update progress bar
 */
function updateProgressBar() {
    const percentage = getProgressPercentage();
    elements.progressBar.style.width = `${percentage}%`;
    elements.progressPercentage.textContent = `${percentage}%`;
}

/**
 * Update navigation buttons state
 */
function updateNavigationButtons() {
    // Previous button - disabled if first question and feedback not shown
    elements.prevBtn.disabled = isFirstQuestion() && !isFeedbackShown();

    const userAnswer = getUserAnswer();
    const hasAnswer = userAnswer !== null && (Array.isArray(userAnswer) ? userAnswer.length > 0 : true);
    const feedbackShown = isFeedbackShown();

    if (feedbackShown) {
        // Feedback has been shown, show Next or Submit Quiz button
        elements.submitAnswerBtn.style.display = 'none';

        if (isLastQuestion()) {
            elements.nextBtn.style.display = 'none';
            elements.submitQuizBtn.style.display = 'inline-block';
        } else {
            elements.nextBtn.style.display = 'inline-block';
            elements.submitQuizBtn.style.display = 'none';
        }
    } else {
        // Feedback not shown yet
        elements.nextBtn.style.display = 'none';
        elements.submitQuizBtn.style.display = 'none';

        if (hasAnswer) {
            elements.submitAnswerBtn.style.display = 'inline-block';
        } else {
            elements.submitAnswerBtn.style.display = 'none';
        }
    }
}

/**
 * Handle submit answer button click
 */
function handleSubmitAnswer() {
    // Mark feedback as shown for this question
    markFeedbackShown();

    // Re-render question to show feedback
    renderQuestion();
}

/**
 * Handle next button click
 */
function handleNextQuestion() {
    if (goToNextQuestion()) {
        renderQuestion();
    }
}

/**
 * Handle previous button click
 */
function handlePreviousQuestion() {
    if (goToPreviousQuestion()) {
        renderQuestion();
    }
}

/**
 * Handle submit quiz
 */
function handleSubmitQuiz() {
    // Calculate results
    const results = calculateResults();

    // Display results
    displayResults(results);
}

/**
 * Display quiz results
 */
function displayResults(results) {
    elements.totalQuestionsEl.textContent = results.totalQuestions;
    elements.correctAnswersEl.textContent = results.correctAnswers;
    elements.wrongAnswersEl.textContent = results.wrongAnswers;
    elements.scorePercentageEl.textContent = `${results.percentage}%`;

    // Display wrong answers if any
    if (results.wrongQuestions.length > 0) {
        elements.wrongAnswersList.style.display = 'block';
        elements.wrongQuestionsContainer.innerHTML = '';

        results.wrongQuestions.forEach((wrongQ, index) => {
            const wrongDiv = document.createElement('div');
            wrongDiv.className = 'wrong-question-item';

            const questionTitle = document.createElement('div');
            questionTitle.className = 'question-title';
            questionTitle.textContent = `${index + 1}. ${wrongQ.question}`;

            const answerInfo = document.createElement('div');
            answerInfo.className = 'answer-info';

            const yourAnswer = document.createElement('div');
            yourAnswer.innerHTML = `<strong>Vaša odpoveď:</strong> <span class="your-answer">${wrongQ.userAnswer || 'Nezodpovedané'}</span>`;

            const correctAnswer = document.createElement('div');
            correctAnswer.innerHTML = `<strong>Správna odpoveď:</strong> <span class="correct-answer">${wrongQ.correctAnswer}</span>`;

            answerInfo.appendChild(yourAnswer);
            answerInfo.appendChild(correctAnswer);

            wrongDiv.appendChild(questionTitle);
            wrongDiv.appendChild(answerInfo);

            elements.wrongQuestionsContainer.appendChild(wrongDiv);
        });
    } else {
        elements.wrongAnswersList.style.display = 'none';
    }

    // Show results section
    showResults();
}

/**
 * Handle restart quiz
 */
function handleRestartQuiz() {
    // Reload questions and reinitialize
    const questions = getQuestions();
    initializeQuiz(questions);

    // Show quiz and render first question
    showQuiz();
    renderQuestion();
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
    elements.prevBtn.addEventListener('click', handlePreviousQuestion);
    elements.submitAnswerBtn.addEventListener('click', handleSubmitAnswer);
    elements.nextBtn.addEventListener('click', handleNextQuestion);
    elements.submitQuizBtn.addEventListener('click', handleSubmitQuiz);
    elements.restartBtn.addEventListener('click', handleRestartQuiz);
}

/**
 * Initialize and start the quiz application
 */
async function startApp() {
    try {
        // Initialize DOM elements
        initializeElements();

        // Show loading
        showLoading();

        // Load questions from JSON
        const questions = await loadQuestions();

        if (!questions || questions.length === 0) {
            throw new Error('No questions loaded');
        }

        // Initialize quiz with shuffled questions
        initializeQuiz(questions);

        // Setup event listeners
        setupEventListeners();

        // Show quiz and render first question
        showQuiz();
        renderQuestion();

        console.log('Quiz app initialized successfully');
    } catch (error) {
        console.error('Error starting app:', error);
        elements.loadingSpinner.innerHTML = `
            <div class="alert alert-danger" role="alert">
                <h4 class="alert-heading">Chyba pri načítaní!</h4>
                <p>Nepodarilo sa načítať otázky. Skontrolujte, či súbor questions.json existuje.</p>
                <hr>
                <p class="mb-0">Chyba: ${error.message}</p>
            </div>
        `;
    }
}

// Start the app when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startApp);
} else {
    startApp();
}
