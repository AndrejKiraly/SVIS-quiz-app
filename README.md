# SVIS Quiz App

A responsive quiz application built with plain HTML, CSS, JavaScript, and Bootstrap 5. The app loads questions from a CSV file, filters them based on criteria, and presents them in a randomized, interactive quiz format. link: https://svis-quiz-app.onrender.com/

## Features

- ✅ **CSV to JSON Conversion**: Automated script to convert CSV questions to JSON format
- ✅ **Smart Filtering**: Only includes questions with numeric values in the "Poznámka" field
- ✅ **Random Shuffling**: Questions and answer options are randomly shuffled on each quiz start
- ✅ **Multiple Question Types**: Supports both single-choice (radio) and multiple-choice (checkbox) questions
- ✅ **Instant Feedback**: Visual feedback shows correct/wrong answers immediately after submission
- ✅ **Progress Tracking**: Visual progress bar and question counter
- ✅ **Score Calculation**: Detailed results with correct/wrong answer counts and percentage
- ✅ **Wrong Answer Review**: View all incorrectly answered questions after completing the quiz
- ✅ **Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices
- ✅ **Static Deployment**: No backend required - can be deployed anywhere as static files

## Project Structure

```
SVIS-quiz-app/
├── index.html                    # Main quiz interface
├── css/
│   └── style.css                # Custom styles
├── js/
│   ├── app.js                   # Main application logic and UI interactions
│   ├── quiz.js                  # Quiz state management and logic
│   └── data.js                  # Data loading from JSON
├── scripts/
│   └── csv-to-json.js           # CSV to JSON converter script
├── questions.json                # Generated questions data (169 questions)
├── Zadané otázky - otázky.csv   # Source CSV file
├── package.json                  # Node.js project configuration
├── BUILD_PLAN.md                 # Detailed build plan
└── README.md                     # This file
```

## Getting Started

### Prerequisites

- Node.js (for running the CSV converter script)
- A web browser (Chrome, Firefox, Safari, Edge)
- A simple HTTP server (Python, Node.js http-server, or any web server)

### Installation

1. **Clone or download the project**
   ```bash
   cd /path/to/SVIS-quiz-app
   ```

2. **Convert CSV to JSON** (if CSV file has been updated)
   ```bash
   node scripts/csv-to-json.js
   ```
   Or use npm script:
   ```bash
   npm run convert
   ```

   This will:
   - Read `Zadané otázky - otázky.csv`
   - Filter questions where "Poznámka" field contains only a number
   - Generate `questions.json` with the filtered questions

3. **Start a local web server**

   **Option 1: Using Python 3**
   ```bash
   python3 -m http.server 8000
   ```

   **Option 2: Using Node.js http-server**
   ```bash
   npx http-server -p 8000
   ```

   **Option 3: Using PHP**
   ```bash
   php -S localhost:8000
   ```

4. **Open in browser**
   Navigate to: `http://localhost:8000`

## How It Works

### CSV Processing

The converter script (`scripts/csv-to-json.js`) processes the CSV file:

1. **Reads** the CSV file line by line
2. **Parses** CSV respecting quoted fields with newlines
3. **Filters** rows where the "Poznámka" (7th column) contains only numeric values
4. **Extracts**:
   - Otázka (Question)
   - Možnosti (Answer options)
   - Správna odpoveď (Correct answer)
5. **Detects** if question is multiple-choice based on correct answer format
6. **Outputs** to `questions.json`

**Filtering Rules:**
- ✅ Include: `Poznámka = "1"`, `"2"`, `"3"`, etc.
- ❌ Exclude: `Poznámka = "(X) ee"`, `"nie z prednášky"`, `"už má"`, `""` (empty), or any non-numeric text

### Question Types

The app automatically detects question types:

- **Single Choice** (Radio buttons): When correct answer is a single letter (e.g., `"a)"`, `"B"`)
- **Multiple Choice** (Checkboxes): When correct answer contains multiple letters (e.g., `"a), b)"`, `"A,C"`)

### Quiz Flow

1. **Initialization**:
   - Loads questions from `questions.json`
   - Shuffles questions randomly
   - Shuffles answer options for each question
   - Displays first question

2. **Answering Questions**:
   - User selects an answer → "Submit Answer" button appears
   - User clicks "Submit Answer" → Instant visual feedback:
     - ✅ Correct answers highlighted in **green**
     - ❌ Wrong selected answers highlighted in **red**
     - All options are disabled (cannot change answer)
   - "Submit Answer" button changes to "Next" button
   - User clicks "Next" → Moves to next question

3. **Navigation**:
   - Can use "Previous" button to review previous questions with feedback
   - Progress bar shows completion percentage
   - All selections are saved automatically

4. **Submission**:
   - On last question, after viewing feedback, "Finish Quiz" button appears
   - Calculates final score based on all answers
   - Displays comprehensive results

5. **Results**:
   - Shows total questions, correct answers, wrong answers
   - Displays percentage score
   - Lists all incorrectly answered questions with correct answers
   - Option to restart the quiz with newly shuffled questions

## Deployment

The app is designed to work as static files and can be deployed to any web hosting platform:

### GitHub Pages

1. Push the project to a GitHub repository
2. Go to Settings → Pages
3. Select the branch and root folder
4. Access via: `https://yourusername.github.io/SVIS-quiz-app/`

### Netlify

1. Drag and drop the project folder to [Netlify Drop](https://app.netlify.com/drop)
2. Or connect your Git repository for continuous deployment

### Vercel

```bash
npm install -g vercel
vercel --prod
```

### Any Web Server

Simply upload all files to your web server's public directory (e.g., `public_html`, `www`, etc.)

**Required files for deployment:**
- `index.html`
- `css/style.css`
- `js/app.js`, `js/quiz.js`, `js/data.js`
- `questions.json`

**Optional files (not needed for deployment):**
- `scripts/csv-to-json.js`
- `Zadané otázky - otázky.csv`
- `package.json`
- `BUILD_PLAN.md`
- `README.md`

## Updating Questions

When the CSV file is updated:

1. Save the new CSV file as `Zadané otázky - otázky.csv`
2. Run the converter:
   ```bash
   npm run convert
   ```
3. The new `questions.json` will be generated
4. Refresh the browser to see new questions

## Technical Details

### Technologies Used

- **HTML5**: Structure and semantic markup
- **CSS3**: Styling with custom properties and responsive design
- **JavaScript (ES6+)**: Quiz logic and interactions
- **Bootstrap 5**: UI components and grid system
- **Node.js**: CSV to JSON conversion script

### Browser Compatibility

- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)
- Mobile browsers (iOS Safari, Chrome Mobile)

### Answer Validation

The app uses smart answer validation:

1. **Extracts** answer identifiers from options (e.g., "a)", "b)", "A", "B")
2. **Compares** user selection with correct answer(s)
3. **Handles** multiple formats: `"a)"`, `"a), b)"`, `"A,C"`, `"a, b"`, etc.
4. **Case-insensitive** comparison

### Shuffling Algorithm

- Uses Fisher-Yates shuffle algorithm for uniform randomization
- Questions are shuffled at quiz initialization
- Answer options are shuffled while maintaining correct answer tracking

## Statistics

Based on current CSV data:

- **Total CSV rows**: 4,437
- **Questions included**: 169 (with numeric Poznámka)
- **Questions skipped**: 4,268 (non-numeric or empty Poznámka)
- **Single choice questions**: 124
- **Multiple choice questions**: 45

## Customization

### Changing Colors

Edit `css/style.css` and modify CSS custom properties:

```css
:root {
    --primary-color: #0d6efd;
    --success-color: #198754;
    --danger-color: #dc3545;
    /* ... */
}
```

### Changing Text

- **Slovak to English**: Edit text in `index.html` and `js/app.js`
- **Question counter format**: Modify in `js/app.js` → `updateQuestionCounter()`

### Adjusting Filtering Logic

Edit `scripts/csv-to-json.js` → `isPureNumber()` function to change filtering criteria

## Troubleshooting

### Questions not loading

- **Check**: Is `questions.json` in the same directory as `index.html`?
- **Check**: Are you accessing the app via HTTP (not `file://`)?
- **Solution**: Start a local web server

### CSV conversion fails

- **Check**: Is the CSV file path correct in `csv-to-json.js`?
- **Check**: Is Node.js installed? Run `node --version`
- **Solution**: Ensure CSV file is in UTF-8 encoding

### Answers not being saved

- **Check**: Browser console for JavaScript errors (F12 → Console)
- **Solution**: Clear browser cache and reload

## License

This project is created for educational purposes.

## Support

For issues or questions, please check the `BUILD_PLAN.md` file for detailed implementation information.

---

**Developed for SVIS Course** 
