/**
 * App Module - UI Interactions and Event Handlers
 */

import { loadQuestions } from './data.js';
import { QuizEngine } from './quiz.js';

class QuizUI {
    constructor() {
        this.quiz = new QuizEngine();
        this.elements = {};
        this.initializeElements();
        this.setupEventListeners();
    }

    /**
     * Initialize DOM element references
     */
    initializeElements() {
        this.elements = {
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
     * Setup event listeners
     */
    setupEventListeners() {
        this.elements.prevBtn.addEventListener('click', () => this.handlePreviousQuestion());
        this.elements.submitAnswerBtn.addEventListener('click', () => this.handleSubmitAnswer());
        this.elements.nextBtn.addEventListener('click', () => this.handleNextQuestion());
        this.elements.submitQuizBtn.addEventListener('click', () => this.handleSubmitQuiz());
        this.elements.restartBtn.addEventListener('click', () => this.handleRestartQuiz());
    }

    /**
     * Start the application
     */
    async start() {
        try {
            this.showLoading();
            const questions = await loadQuestions();

            if (!questions || questions.length === 0) {
                throw new Error('No questions loaded');
            }

            this.quiz.initialize(questions);
            this.showQuiz();
            this.renderQuestion();

            console.log('Quiz app initialized successfully');
        } catch (error) {
            console.error('Error starting app:', error);
            this.elements.loadingSpinner.innerHTML = `
                <div class="alert alert-danger" role="alert">
                    <h4 class="alert-heading">Chyba pri načítaní!</h4>
                    <p>Nepodarilo sa načítať otázky. Skontrolujte, či súbor questions.json existuje.</p>
                    <hr>
                    <p class="mb-0">Chyba: ${error.message}</p>
                </div>
            `;
        }
    }

    showLoading() {
        this.elements.loadingSpinner.style.display = 'block';
        this.elements.quizContainer.style.display = 'none';
        this.elements.resultsContainer.style.display = 'none';
    }

    showQuiz() {
        this.elements.loadingSpinner.style.display = 'none';
        this.elements.quizContainer.style.display = 'block';
        this.elements.resultsContainer.style.display = 'none';
    }

    showResults() {
        this.elements.loadingSpinner.style.display = 'none';
        this.elements.quizContainer.style.display = 'none';
        this.elements.resultsContainer.style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    renderQuestion() {
        const question = this.quiz.getCurrentQuestion();
        if (!question) return;

        // Update question text
        this.elements.questionText.textContent = question.question;

        // Clear previous options
        this.elements.optionsContainer.innerHTML = '';

        const feedbackShown = this.quiz.isFeedbackShown();
        const inputType = question.isMultipleChoice ? 'checkbox' : 'radio';
        const inputName = question.isMultipleChoice ? `question-${this.quiz.getCurrentQuestionIndex()}` : 'answer';

        const savedAnswer = this.quiz.getUserAnswer();
        const savedAnswers = savedAnswer ? (Array.isArray(savedAnswer) ? savedAnswer : [savedAnswer]) : [];

        // Create document fragment for better performance
        const fragment = document.createDocumentFragment();

        question.options.forEach((option, index) => {
            const optionId = `option-${index}`;
            const optionText = typeof option === 'object' ? option.text : option;

            // Check if option was selected
            const isChecked = savedAnswers.some(savedAns => {
                if (typeof savedAns === 'object' && typeof option === 'object') {
                    return savedAns.originalLetter === option.originalLetter;
                }
                return savedAns === option;
            });

            const isCorrectAnswer = this.quiz.checkOptionCorrectness(option, question.correctAnswer);

            const optionDiv = document.createElement('div');
            let className = 'option-item';

            if (feedbackShown) {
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
            input.value = typeof option === 'object' ? JSON.stringify(option) : option;
            input.checked = isChecked;
            input.disabled = feedbackShown;

            const label = document.createElement('label');
            label.htmlFor = optionId;
            const displayLetter = String.fromCharCode(97 + index); // a, b, c, d
            label.textContent = `${displayLetter}) ${optionText}`;

            if (!feedbackShown) {
                optionDiv.addEventListener('click', (e) => {
                    if (e.target !== input) {
                        input.click();
                    }
                });
                input.addEventListener('change', (e) => this.handleAnswerSelection(e));
            }

            optionDiv.appendChild(input);
            optionDiv.appendChild(label);
            fragment.appendChild(optionDiv);
        });

        this.elements.optionsContainer.appendChild(fragment);

        this.updateQuestionCounter();
        this.updateProgressBar();
        this.updateNavigationButtons();
    }

    handleAnswerSelection(event) {
        const question = this.quiz.getCurrentQuestion();
        const input = event.target;

        // Update visual selection
        const allOptions = this.elements.optionsContainer.querySelectorAll('.option-item');
        allOptions.forEach(opt => opt.classList.remove('selected'));

        if (question.isMultipleChoice) {
            const checkedInputs = this.elements.optionsContainer.querySelectorAll('input:checked');
            const selectedAnswers = Array.from(checkedInputs).map(inp => {
                try {
                    return JSON.parse(inp.value);
                } catch {
                    return inp.value;
                }
            });
            this.quiz.saveAnswer(selectedAnswers);

            checkedInputs.forEach(inp => {
                inp.closest('.option-item').classList.add('selected');
            });
        } else {
            let answerValue;
            try {
                answerValue = JSON.parse(input.value);
            } catch {
                answerValue = input.value;
            }
            this.quiz.saveAnswer(answerValue);
            input.closest('.option-item').classList.add('selected');
        }

        this.updateNavigationButtons();
    }

    updateQuestionCounter() {
        const current = this.quiz.getCurrentQuestionIndex() + 1;
        const total = this.quiz.getTotalQuestions();
        this.elements.questionCounter.textContent = `Otázka ${current} z ${total}`;
    }

    updateProgressBar() {
        const total = this.quiz.getTotalQuestions();
        if (total === 0) return;
        const percentage = Math.round(((this.quiz.getCurrentQuestionIndex() + 1) / total) * 100);
        this.elements.progressBar.style.width = `${percentage}%`;
        this.elements.progressPercentage.textContent = `${percentage}%`;
    }

    updateNavigationButtons() {
        this.elements.prevBtn.disabled = this.quiz.isFirstQuestion() && !this.quiz.isFeedbackShown();

        const userAnswer = this.quiz.getUserAnswer();
        const hasAnswer = userAnswer !== null && (Array.isArray(userAnswer) ? userAnswer.length > 0 : true);
        const feedbackShown = this.quiz.isFeedbackShown();

        if (feedbackShown) {
            this.elements.submitAnswerBtn.style.display = 'none';
            if (this.quiz.isLastQuestion()) {
                this.elements.nextBtn.style.display = 'none';
                this.elements.submitQuizBtn.style.display = 'inline-block';
            } else {
                this.elements.nextBtn.style.display = 'inline-block';
                this.elements.submitQuizBtn.style.display = 'none';
            }
        } else {
            this.elements.nextBtn.style.display = 'none';
            this.elements.submitQuizBtn.style.display = 'none';
            this.elements.submitAnswerBtn.style.display = hasAnswer ? 'inline-block' : 'none';
        }
    }

    handleSubmitAnswer() {
        this.quiz.markFeedbackShown();
        this.renderQuestion();
    }

    handleNextQuestion() {
        if (this.quiz.goToNextQuestion()) {
            this.renderQuestion();
        }
    }

    handlePreviousQuestion() {
        if (this.quiz.goToPreviousQuestion()) {
            this.renderQuestion();
        }
    }

    handleSubmitQuiz() {
        const results = this.quiz.calculateResults();
        this.displayResults(results);
    }

    /**
     * Format answer to show letter(s) with corresponding text
     * E.g., "b)" with options -> "b) LinkedIn"
     * E.g., "a), b)" with options -> "a) Option A, b) Option B"
     */
    formatAnswerWithText(answerLetters, options) {
        if (!answerLetters) return 'Nezodpovedané';

        // Parse letters from string like "b)" or "a), b)"
        const letters = answerLetters.match(/[a-e]/gi) || [];

        const formatted = letters.map(letter => {
            const lowerLetter = letter.toLowerCase();

            // Find matching option by originalLetter
            const option = options.find(opt => opt.originalLetter === lowerLetter);

            if (option) {
                return `${lowerLetter}) ${option.text}`;
            }
            return `${lowerLetter})`;
        });

        return formatted.join(', ');
    }

    displayResults(results) {
        this.elements.totalQuestionsEl.textContent = results.totalQuestions;
        this.elements.correctAnswersEl.textContent = results.correctAnswers;
        this.elements.wrongAnswersEl.textContent = results.wrongAnswers;
        this.elements.scorePercentageEl.textContent = `${results.percentage}%`;

        if (results.wrongQuestions.length > 0) {
            this.elements.wrongAnswersList.style.display = 'block';
            this.elements.wrongQuestionsContainer.innerHTML = '';

            const fragment = document.createDocumentFragment();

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

                // Format correct answer with text
                const correctAnswerDisplay = this.formatAnswerWithText(wrongQ.correctAnswer, wrongQ.options);

                const correctAnswer = document.createElement('div');
                correctAnswer.innerHTML = `<strong>Správna odpoveď:</strong> <span class="correct-answer">${correctAnswerDisplay}</span>`;

                answerInfo.appendChild(yourAnswer);
                answerInfo.appendChild(correctAnswer);

                wrongDiv.appendChild(questionTitle);
                wrongDiv.appendChild(answerInfo);

                fragment.appendChild(wrongDiv);
            });

            this.elements.wrongQuestionsContainer.appendChild(fragment);
        } else {
            this.elements.wrongAnswersList.style.display = 'none';
        }

        this.showResults();
    }

    handleRestartQuiz() {
        // Re-initialize with same questions but reshuffled
        // Or we could reload questions, but using existing loaded questions is faster
        // The quiz engine initialize method reshuffles
        this.quiz.initialize(this.quiz.questions.map(q => {
            // Restore original options if we have them, or just use current options (which are shuffled)
            // Ideally we should have kept the original clean data.
            // But QuizEngine.initialize expects questions array.
            // Let's rely on the fact that QuizEngine handles shuffling.
            // However, we need to pass "clean" questions or handle re-shuffling correctly.
            // The current implementation of QuizEngine._shuffleOptions takes question.options.
            // If we pass already shuffled options, it just reshuffles them again, which is fine.
            // But we need to make sure we don't lose any data.
            return q;
        }));

        this.showQuiz();
        this.renderQuestion();
    }
}

// Start the app when DOM is loaded
const app = new QuizUI();
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => app.start());
} else {
    app.start();
}
