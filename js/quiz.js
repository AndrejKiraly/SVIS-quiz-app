/**
 * Quiz Logic Module
 * Handles quiz state, shuffling, answer validation
 */

export class QuizEngine {
    constructor() {
        this.questions = [];
        this.currentQuestionIndex = 0;
        this.userAnswers = {};
        this.feedbackShown = {};
        this.startTime = null;
        this.endTime = null;
    }

    /**
     * Fisher-Yates shuffle algorithm
     * Randomly shuffles array in place
     */
    _shuffleArray(array) {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    /**
     * Shuffle answer options while maintaining correct answer tracking
     */
    _shuffleOptions(question) {
        const options = [...question.options];
        const shuffled = this._shuffleArray(options);

        return {
            ...question,
            options: shuffled,
            originalOptions: [...question.options]
        };
    }

    /**
     * Extract answer identifier from option
     */
    _extractAnswerIdentifier(option) {
        if (typeof option === 'object' && option.originalLetter) {
            return option.originalLetter.toLowerCase();
        }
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
     */
    _parseCorrectAnswers(correctAnswer) {
        if (!correctAnswer) return [];
        const matches = correctAnswer.match(/[a-d]/gi);
        if (matches) {
            return matches.map(m => m.toLowerCase());
        }
        return [];
    }

    /**
     * Initialize quiz with questions
     */
    initialize(questions) {
        const shuffledQuestions = this._shuffleArray(questions);
        this.questions = shuffledQuestions.map(q => this._shuffleOptions(q));
        this.currentQuestionIndex = 0;
        this.userAnswers = {};
        this.feedbackShown = {};
        this.startTime = new Date();
        this.endTime = null;

        console.log(`Quiz initialized with ${this.questions.length} questions`);
        return this.questions;
    }

    getCurrentQuestion() {
        return this.questions[this.currentQuestionIndex];
    }

    getTotalQuestions() {
        return this.questions.length;
    }

    getCurrentQuestionIndex() {
        return this.currentQuestionIndex;
    }

    goToNextQuestion() {
        if (this.currentQuestionIndex < this.questions.length - 1) {
            this.currentQuestionIndex++;
            return true;
        }
        return false;
    }

    goToPreviousQuestion() {
        if (this.currentQuestionIndex > 0) {
            this.currentQuestionIndex--;
            return true;
        }
        return false;
    }

    isFirstQuestion() {
        return this.currentQuestionIndex === 0;
    }

    isLastQuestion() {
        return this.currentQuestionIndex === this.questions.length - 1;
    }

    saveAnswer(answer) {
        this.userAnswers[this.currentQuestionIndex] = answer;
    }

    getUserAnswer(questionIndex = null) {
        const index = questionIndex !== null ? questionIndex : this.currentQuestionIndex;
        return this.userAnswers[index] || null;
    }

    isFeedbackShown(questionIndex = null) {
        const index = questionIndex !== null ? questionIndex : this.currentQuestionIndex;
        return this.feedbackShown[index] === true;
    }

    markFeedbackShown() {
        this.feedbackShown[this.currentQuestionIndex] = true;
    }

    isAnswerCorrect(userAnswer, correctAnswer) {
        const correctIdentifiers = this._parseCorrectAnswers(correctAnswer);
        const userAnswers = Array.isArray(userAnswer) ? userAnswer : [userAnswer];

        const userIdentifiers = userAnswers.map(ans => this._extractAnswerIdentifier(ans)).sort();
        const sortedCorrect = correctIdentifiers.sort();

        if (userIdentifiers.length !== sortedCorrect.length) {
            return false;
        }

        return userIdentifiers.every((id, index) => id === sortedCorrect[index]);
    }

    calculateResults() {
        this.endTime = new Date();

        const results = {
            totalQuestions: this.questions.length,
            correctAnswers: 0,
            wrongAnswers: 0,
            wrongQuestions: [],
            percentage: 0,
            timeTaken: Math.floor((this.endTime - this.startTime) / 1000)
        };

        this.questions.forEach((question, index) => {
            const userAnswer = this.userAnswers[index];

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

            const isCorrect = this.isAnswerCorrect(userAnswer, question.correctAnswer);

            if (isCorrect) {
                results.correctAnswers++;
            } else {
                results.wrongAnswers++;

                // Format user answer to show letter(s) with text
                let formattedUserAnswer;
                if (Array.isArray(userAnswer)) {
                    formattedUserAnswer = userAnswer.map(ans => {
                        if (typeof ans === 'object') {
                            return `${ans.originalLetter}) ${ans.text}`;
                        }
                        return ans;
                    }).join(', ');
                } else if (typeof userAnswer === 'object') {
                    formattedUserAnswer = `${userAnswer.originalLetter}) ${userAnswer.text}`;
                } else {
                    formattedUserAnswer = userAnswer;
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

    // Helper for UI to check if an option is correct
    checkOptionCorrectness(option, correctAnswer) {
        const correctIdentifiers = this._parseCorrectAnswers(correctAnswer);
        const optionIdentifier = this._extractAnswerIdentifier(option);
        return correctIdentifiers.includes(optionIdentifier);
    }
}
