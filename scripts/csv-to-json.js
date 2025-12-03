const fs = require('fs');
const path = require('path');
const readline = require('readline');

/**
 * CSV to JSON Converter for Quiz App
 * Adapted for "Zadané otázky" CSV format with embedded options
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
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Check if string is a pure number
 */
function isPureNumber(str) {
  return /^\d+$/.test(str.trim());
}

/**
 * Remove letter prefix from text
 * E.g., "a) Text" -> "Text", "A) Text" -> "Text"
 */
function cleanOptionText(text) {
  return text.replace(/^[a-eA-E]\)\s*/, '').trim();
}

/**
 * Extract original letter identifier if present (single letter from start)
 * E.g., "a) Text" -> "a"
 * Used for parsing individual options
 */
function extractOriginalLetter(text) {
  const match = text.match(/^([a-eA-E])\)/);
  return match ? match[1].toLowerCase() : null;
}

/**
 * Extract ALL letter identifiers from answer string
 * E.g., "a), b), d)" -> ["a", "b", "d"]
 * E.g., "A,C" -> ["a", "c"]
 * E.g., "a) Text, b) More text" -> ["a", "b"]
 * E.g., "a) Bratislava" -> ["a"] (not ["a", "b"])
 */
function extractAllLetters(text) {
  if (!text) return [];

  const letters = [];

  // Strategy: Split by ), and , to get answer segments
  const segments = text.split(/[),]/);

  for (const segment of segments) {
    const trimmed = segment.trim();

    // Check if segment is just a single letter a-e or A-E
    if (/^[a-eA-E]$/.test(trimmed)) {
      letters.push(trimmed.toLowerCase());
    }
    // Check if segment starts with the letter pattern (e.g., "a Text")
    else if (/^[a-eA-E]\s/.test(trimmed)) {
      const letter = trimmed.charAt(0).toLowerCase();
      letters.push(letter);
    }
    // Check if segment ends with a single letter (after splitting by ) or ,)
    // This handles cases like "some text b" where b) was split
    else if (/\s[a-eA-E]$/.test(trimmed)) {
      const letter = trimmed.charAt(trimmed.length - 1).toLowerCase();
      letters.push(letter);
    }
  }

  // Remove duplicates and sort
  const unique = [...new Set(letters)];
  return unique.sort();
}

/**
 * Parse options from a single text field
 * Handles formats like:
 * - "a) Option1, b) Option2, c) Option3"
 * - "a)Option1 b)Option2 c)Option3"
 * - Multi-line options
 */
function parseOptionsFromText(optionsText) {
  if (!optionsText) return [];

  const options = [];

  // First try: Split by newlines (for multi-line format)
  let lines = optionsText.split(/\n+/).map(opt => opt.trim()).filter(opt => opt.length > 0);

  // If we have multiple lines with letter patterns, use them
  if (lines.length > 1 && lines.every(line => /^[a-eA-E]\)/.test(line))) {
    return lines.map(line => {
      const letter = extractOriginalLetter(line);
      return {
        originalLetter: letter || 'a',
        text: cleanOptionText(line)
      };
    });
  }

  // Second try: Single line with patterns like "a) text, b) text" or "a)text b)text"
  const singleText = lines.join(' ').trim();

  // Split right before each letter followed by )
  const segments = singleText.split(/(?=[a-eA-E]\))/);

  segments.forEach(segment => {
    const trimmed = segment.trim();
    if (trimmed.length > 0 && /^[a-eA-E]\)/.test(trimmed)) {
      const letter = extractOriginalLetter(trimmed);
      if (letter) {
        options.push({
          originalLetter: letter,
          text: cleanOptionText(trimmed)
        });
      }
    }
  });

  // Third try: If no letter patterns found, split by comma and assign letters
  if (options.length === 0 && singleText.includes(',')) {
    const parts = singleText.split(',').map(p => p.trim()).filter(p => p.length > 0);
    return parts.map((text, idx) => ({
      originalLetter: String.fromCharCode(97 + idx), // a, b, c, d, e
      text: text
    }));
  }

  return options;
}

/**
 * Detect if question has multiple correct answers
 */
function isMultipleChoice(correctAnswer) {
  if (!correctAnswer) return false;
  const hasComma = correctAnswer.includes(',');
  const multipleLetters = (correctAnswer.match(/[a-d]/gi) || []).length > 1;
  return hasComma || multipleLetters;
}

/**
 * Map text answer to letter based on options
 */
function mapTextAnswerToLetter(textAnswer, options) {
  if (!options || options.length === 0) return null;
  
  // Clean the answer text (remove "b)" prefix if present to match against option text)
  const cleanAnswer = cleanOptionText(textAnswer).toLowerCase();

  for (let i = 0; i < options.length; i++) {
    const option = options[i];
    const optionText = option.text.toLowerCase().trim();
    
    // Check for exact match or substring match
    if (optionText === cleanAnswer || (optionText.length > 5 && optionText.includes(cleanAnswer))) {
      return option.originalLetter + ')';
    }
  }
  return null;
}

/**
 * Normalize correct answer format
 * Handles both single and multiple correct answers
 */
function normalizeCorrectAnswer(correctAnswer, options) {
  if (!correctAnswer) return '';

  // 1. Try to extract all letters from the answer string
  const letters = extractAllLetters(correctAnswer);

  if (letters.length > 0) {
    // Return formatted as "a), b), c)"
    return letters.map(l => l + ')').join(', ');
  }

  // 2. If no letters found (e.g. answer is "Text" or "LinkedIn"), map text to option letters
  const mapped = mapTextAnswerToLetter(correctAnswer, options);
  if (mapped) {
    return mapped;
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
  console.log('Format: "Zadané otázky" with embedded options');

  const fileStream = fs.createReadStream(INPUT_CSV);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  let buffer = '';
  let inQuotedField = false;

  for await (const line of rl) {
    lineNumber++;

    // Handle multi-line fields
    buffer += (buffer ? '\n' : '') + line;
    const quoteCount = (buffer.match(/"/g) || []).length;
    inQuotedField = quoteCount % 2 !== 0;

    if (inQuotedField) {
      continue;
    }

    const fields = parseCSVLine(buffer);
    buffer = '';

    // Skip header row
    if (lineNumber === 1) {
      console.log('Skipping header line...');
      continue;
    }

    // "Zadané otázky" CSV Structure:
    // 0: Timestamp
    // 1: Vaše ID
    // 2: Prednáška
    // 3: Otázka (Question Text)
    // 4: Možnosti (Options - all in one field)
    // 5: Správna odpoveď (Correct Answer)
    // 6: Poznámka (Note)

    if (fields.length < 6) {
      // Skip lines that are too short
      continue;
    }

    const questionText = fields[3]; // Column 3 is question
    const optionsText = fields[4];   // Column 4 is options
    const correctAnswerRaw = fields[5]; // Column 5 is correct answer
    const note = fields[6];          // Column 6 is poznámka

    if (!questionText || !optionsText) {
      // Skip empty questions
      continue;
    }

    // Filter by poznámka field - must be a pure number
    if (!note || !isPureNumber(note)) {
      skippedCount++;
      continue;
    }

    // Parse options from single text field
    const options = parseOptionsFromText(optionsText);

    if (options.length === 0) {
      console.log(`Line ${lineNumber}: Skipping - no options found for "${questionText.substring(0, 30)}..."`);
      skippedCount++;
      continue;
    }

    // Determine correct answer
    // Note: Column 8 often contains the full text like "b) Answer Text"
    const normalizedAnswer = normalizeCorrectAnswer(correctAnswerRaw, options);

    const questionObj = {
      question: questionText,
      options: options,
      correctAnswer: normalizedAnswer,
      isMultipleChoice: isMultipleChoice(normalizedAnswer)
    };

    questions.push(questionObj);
    includedCount++;
  }

  console.log('\n--- Conversion Summary ---');
  console.log(`Total lines processed: ${lineNumber}`);
  console.log(`Questions included: ${includedCount}`);
  console.log(`Questions skipped: ${skippedCount}`);
  console.log(`Single choice questions: ${questions.filter(q => !q.isMultipleChoice).length}`);
  console.log(`Multiple choice questions: ${questions.filter(q => q.isMultipleChoice).length}`);

  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(questions, null, 2), 'utf-8');
  console.log(`\n✓ Successfully wrote ${questions.length} questions to: ${OUTPUT_JSON}`);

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