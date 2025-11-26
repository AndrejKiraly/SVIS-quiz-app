const fs = require('fs');
const path = require('path');
const readline = require('readline');

/**
 * CSV to JSON Converter for Quiz App
 * Filters questions where Poznámka field contains only a number
 */

const INPUT_CSV = path.join(__dirname, '..', 'Zadané otázky - otázky.csv');
const OUTPUT_JSON = path.join(__dirname, '..', 'questions.json');

/**
 * Parse a CSV line respecting quoted fields
 */
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // Escaped quote
        current += '"';
        i++; // Skip next quote
      } else {
        // Toggle quote state
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      // Field separator
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  // Add last field
  result.push(current.trim());

  return result;
}

/**
 * Check if string is a pure number (only digits)
 */
function isPureNumber(str) {
  return /^\d+$/.test(str.trim());
}

/**
 * Parse answer options from the Možnosti field
 * Handles both multi-line options and single-line options with patterns like "a) text b) text"
 */
function parseOptions(optionsText) {
  if (!optionsText) return [];

  // First try: Split by newlines (for properly formatted questions)
  let options = optionsText.split(/\n+/).map(opt => opt.trim()).filter(opt => opt.length > 0);

  // If we have multiple lines, check if each line is a separate option
  if (options.length > 1) {
    // Check if lines start with letter patterns
    const hasLetterPattern = options.every(opt => /^[a-z]\)/i.test(opt));
    if (hasLetterPattern) {
      return options;
    }
  }

  // Second try: Single line with patterns like "a) text b) text" or "a)text b)text"
  // Split by pattern: space (or nothing) followed by letter and closing parenthesis
  const singleLinePattern = /\s*([a-dA-D])\)\s*/;

  if (singleLinePattern.test(optionsText)) {
    // Split using lookahead to keep the letter markers
    options = optionsText.split(/\s+(?=[a-dA-D]\))/).map(opt => opt.trim()).filter(opt => opt.length > 0);

    // If still only one option, try more aggressive split
    if (options.length <= 1) {
      // Split right before each letter followed by )
      const parts = optionsText.split(/(?=[a-dA-D]\))/);
      options = parts.map(opt => opt.trim()).filter(opt => opt.length > 0 && /^[a-dA-D]\)/.test(opt));
    }

    return options;
  }

  // Third try: Options separated by commas (like "Instagram, Linkedin, Facebook")
  if (options.length === 1 && optionsText.includes(',')) {
    const commaSplit = optionsText.split(',').map(opt => opt.trim()).filter(opt => opt.length > 0);

    // Only use comma split if we don't have letter patterns
    if (commaSplit.length > 1 && !commaSplit[0].match(/^[a-dA-D]\)/)) {
      // Add letter prefixes a), b), c), d)
      return commaSplit.map((opt, idx) => {
        const letter = String.fromCharCode(97 + idx); // a, b, c, d
        return `${letter}) ${opt}`;
      });
    }
  }

  return options;
}

/**
 * Detect if question has multiple correct answers
 */
function isMultipleChoice(correctAnswer) {
  if (!correctAnswer) return false;

  // Check for patterns like "a), b)" or "a,b" or "A,C"
  const hasComma = correctAnswer.includes(',');
  const multipleLetters = (correctAnswer.match(/[a-d]/gi) || []).length > 1;

  return hasComma || multipleLetters;
}

/**
 * Extract answer identifiers from correct answer text
 * Handles cases where correct answer contains full text like:
 * "A) Full text here. B) Another text here."
 * Returns: "A), B)"
 */
function extractAnswerIdentifiers(correctAnswer) {
  if (!correctAnswer) return '';

  // Extract all letter identifiers with parentheses (a-d, A-D)
  const matches = correctAnswer.match(/[a-d]\)/gi);

  if (matches && matches.length > 0) {
    // Remove duplicates and normalize to lowercase
    const uniqueMatches = [...new Set(matches.map(m => m.toLowerCase()))];
    return uniqueMatches.join(', ');
  }

  // If no matches found with parentheses, try to find just letters
  const letterMatches = correctAnswer.match(/[a-d]/gi);
  if (letterMatches && letterMatches.length > 0) {
    // Return unique letters only
    const uniqueLetters = [...new Set(letterMatches.map(l => l.toLowerCase()))];
    return uniqueLetters.map(l => l + ')').join(', ');
  }

  // Return original if no pattern found
  return correctAnswer.trim();
}

/**
 * Normalize correct answer format
 */
function normalizeCorrectAnswer(correctAnswer) {
  if (!correctAnswer) return '';

  // First, try to extract just the identifiers
  const extracted = extractAnswerIdentifiers(correctAnswer);

  // Remove extra spaces and normalize
  return extracted.trim();
}

/**
 * Main conversion function
 */
async function convertCSVToJSON() {
  const questions = [];
  let lineNumber = 0;
  let skippedCount = 0;
  let includedCount = 0;

  console.log('Starting CSV to JSON conversion...');
  console.log(`Reading from: ${INPUT_CSV}`);

  const fileStream = fs.createReadStream(INPUT_CSV);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  let buffer = '';
  let inQuotedField = false;

  for await (const line of rl) {
    lineNumber++;

    // Skip header line
    if (lineNumber === 1) {
      console.log('Skipping header line...');
      continue;
    }

    // Handle multi-line fields (quoted fields containing newlines)
    buffer += (buffer ? '\n' : '') + line;

    // Count quotes to determine if we're in a quoted field
    const quoteCount = (buffer.match(/"/g) || []).length;
    inQuotedField = quoteCount % 2 !== 0;

    if (inQuotedField) {
      // Still inside a quoted field, continue reading
      continue;
    }

    // We have a complete row, parse it
    const fields = parseCSVLine(buffer);
    buffer = '';

    // CSV Structure:
    // 0: Timestamp
    // 1: Vaše ID
    // 2: Prednáška
    // 3: Otázka
    // 4: Možnosti
    // 5: Správna odpoveď
    // 6: Poznámka

    if (fields.length < 7) {
      console.log(`Line ${lineNumber}: Skipping - insufficient fields (${fields.length})`);
      skippedCount++;
      continue;
    }

    const poznamka = fields[6];

    // Filter: Only include rows where Poznámka is a pure number
    if (!isPureNumber(poznamka)) {
      skippedCount++;
      continue;
    }

    const questionText = fields[3];
    const optionsText = fields[4];
    const correctAnswer = fields[5];

    if (!questionText || !optionsText || !correctAnswer) {
      console.log(`Line ${lineNumber}: Skipping - missing required fields`);
      skippedCount++;
      continue;
    }

    const options = parseOptions(optionsText);

    if (options.length === 0) {
      console.log(`Line ${lineNumber}: Skipping - no valid options found`);
      skippedCount++;
      continue;
    }

    const questionObj = {
      question: questionText,
      options: options,
      correctAnswer: normalizeCorrectAnswer(correctAnswer),
      isMultipleChoice: isMultipleChoice(correctAnswer)
    };

    questions.push(questionObj);
    includedCount++;
  }

  console.log('\n--- Conversion Summary ---');
  console.log(`Total lines processed: ${lineNumber - 1}`);
  console.log(`Questions included: ${includedCount}`);
  console.log(`Questions skipped: ${skippedCount}`);
  console.log(`Single choice questions: ${questions.filter(q => !q.isMultipleChoice).length}`);
  console.log(`Multiple choice questions: ${questions.filter(q => q.isMultipleChoice).length}`);

  // Write to JSON file
  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(questions, null, 2), 'utf-8');
  console.log(`\n✓ Successfully wrote ${questions.length} questions to: ${OUTPUT_JSON}`);

  // Show first question as example
  if (questions.length > 0) {
    console.log('\n--- Example Question ---');
    console.log(JSON.stringify(questions[0], null, 2));
  }
}

// Run the converter
convertCSVToJSON().catch(error => {
  console.error('Error during conversion:', error);
  process.exit(1);
});
