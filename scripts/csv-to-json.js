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
 * Extract original letter identifier from an option string
 * E.g., "a) Text" -> "a", "b)Text" -> "b"
 */
function extractOriginalLetter(optionText) {
  const match = optionText.match(/^([a-eA-E])\)/);
  return match ? match[1].toLowerCase() : null;
}

/**
 * Remove letter prefix from option text
 * E.g., "a) Text" -> "Text", "b)Text" -> "Text"
 */
function removeLetterPrefix(optionText) {
  return optionText.replace(/^[a-eA-E]\)\s*/, '').trim();
}

/**
 * Parse answer options from the Možnosti field
 * Returns array of objects: [{originalLetter: 'a', text: 'Option text'}, ...]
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
      return options.map(opt => ({
        originalLetter: extractOriginalLetter(opt),
        text: removeLetterPrefix(opt)
      }));
    }
  }

  // Second try: Single line with patterns like "a) text b) text" or "a)text b)text"
  // Also handles "d)Claude e)Gemini" where there's no space before the next letter
  const singleLinePattern = /([a-eA-E])\)/;

  if (singleLinePattern.test(optionsText)) {
    // Most aggressive: split right before EACH letter followed by )
    // This handles all cases: "a)X b)Y", "a) X b) Y", "a)X1 b)Y2", and "d)X e)Y"
    const parts = optionsText.split(/(?=[a-eA-E]\))/);
    options = parts
      .map(opt => opt.trim())
      .filter(opt => opt.length > 0 && /^[a-eA-E]\)/.test(opt));

    if (options.length > 1) {
      return options.map(opt => ({
        originalLetter: extractOriginalLetter(opt),
        text: removeLetterPrefix(opt)
      }));
    }
  }

  // Third try: Options separated by commas (like "Instagram, Linkedin, Facebook")
  if (options.length === 1 && optionsText.includes(',')) {
    const commaSplit = optionsText.split(',').map(opt => opt.trim()).filter(opt => opt.length > 0);

    // Only use comma split if we don't have letter patterns
    if (commaSplit.length > 1 && !commaSplit[0].match(/^[a-dA-D]\)/)) {
      // Assign letter prefixes a), b), c), d) as original letters
      return commaSplit.map((opt, idx) => {
        const letter = String.fromCharCode(97 + idx); // a, b, c, d
        return {
          originalLetter: letter,
          text: opt
        };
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

  // If no matches found with parentheses, return empty string
  // This allows text-based answers to be mapped to letters via mapTextAnswerToLetter
  return '';
}

/**
 * Map text answer to letter based on options
 * E.g., "Linkedin" with options [{originalLetter: 'b', text: 'Linkedin'}, ...] -> "b)"
 * Returns the ORIGINAL letter from CSV, not position-based letter
 */
function mapTextAnswerToLetter(textAnswer, options) {
  if (!options || options.length === 0) return null;

  const cleanAnswer = textAnswer.trim().toLowerCase();

  for (let i = 0; i < options.length; i++) {
    const option = options[i];

    // Handle both object format {originalLetter, text} and string format
    if (typeof option === 'object' && option.text) {
      const optionText = option.text.toLowerCase().trim();

      if (optionText === cleanAnswer || optionText.includes(cleanAnswer)) {
        // Return the ORIGINAL letter from CSV
        return option.originalLetter + ')';
      }
    }
  }

  return null;
}

/**
 * Normalize correct answer format
 */
function normalizeCorrectAnswer(correctAnswer, options) {
  if (!correctAnswer) return '';

  // First, try to extract letter identifiers (like "a)", "b)")
  const extracted = extractAnswerIdentifiers(correctAnswer);

  // If we found letter patterns, use them
  if (extracted && /[a-e]\)/i.test(extracted)) {
    return extracted.trim();
  }

  // Otherwise, try to map text answer to letter based on options
  if (options && options.length > 0) {
    const mapped = mapTextAnswerToLetter(correctAnswer, options);
    if (mapped) {
      return mapped;
    }
  }

  // Fallback: return original
  return correctAnswer.trim();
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
      correctAnswer: normalizeCorrectAnswer(correctAnswer, options),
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
