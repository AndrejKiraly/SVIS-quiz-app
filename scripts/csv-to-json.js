const fs = require('fs');
const path = require('path');
const readline = require('readline');

/**
 * CSV to JSON Converter for Quiz App
 * Adapted for new CSV format (Column based options)
 */
const INPUT_CSV = path.join(__dirname, '..', 'SVIS_Skuska_PT.csv');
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
 * Remove letter prefix from text
 * E.g., "a) Text" -> "Text", "A) Text" -> "Text"
 */
function cleanOptionText(text) {
  return text.replace(/^[a-eA-E]\)\s*/, '').trim();
}

/**
 * Extract original letter identifier if present
 * E.g., "a) Text" -> "a"
 */
function extractOriginalLetter(text) {
  const match = text.match(/^([a-eA-E])\)/);
  return match ? match[1].toLowerCase() : null;
}

/**
 * NEW: Parse options from specific columns (2,3,4,5,6)
 */
function getOptionsFromRow(fields) {
  const options = [];
  // Indices for Options A, B, C, D, E in the new CSV structure
  const optionIndices = [2, 3, 4, 5, 6]; 
  // Corresponding default letters if prefixes are missing
  const defaultLetters = ['a', 'b', 'c', 'd', 'e'];

  optionIndices.forEach((colIndex, i) => {
    // Check if column exists and is not empty
    if (fields[colIndex] && fields[colIndex].trim().length > 0) {
      const rawText = fields[colIndex].trim();
      
      // Try to find existing letter prefix (e.g. "a) ...")
      let letter = extractOriginalLetter(rawText);
      
      // If no prefix found (e.g. option is just "1"), assign based on column position
      if (!letter) {
        letter = defaultLetters[i];
      }

      options.push({
        originalLetter: letter,
        text: cleanOptionText(rawText) // Store text without "a)" prefix
      });
    }
  });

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
 */
function normalizeCorrectAnswer(correctAnswer, options) {
  if (!correctAnswer) return '';

  // 1. If the answer column explicitly contains a letter prefix (e.g., "b) Text"), use that letter.
  const extractedLetter = extractOriginalLetter(correctAnswer);
  if (extractedLetter) {
    return extractedLetter + ')';
  }

  // 2. If no letter found (e.g. answer is "Text" or "1"), map the text to the option letters.
  const mapped = mapTextAnswerToLetter(correctAnswer, options);
  if (mapped) {
    return mapped;
  }

  // Fallback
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

  console.log('Starting CSV to JSON conversion (New Format)...');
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

    // Handle multi-line fields
    buffer += (buffer ? '\n' : '') + line;
    const quoteCount = (buffer.match(/"/g) || []).length;
    inQuotedField = quoteCount % 2 !== 0;

    if (inQuotedField) {
      continue;
    }

    const fields = parseCSVLine(buffer);
    buffer = '';

    // NEW CSV Structure Mapping:
    // 0: Question Text
    // 2: Option A
    // 3: Option B
    // 4: Option C
    // 5: Option D
    // 6: Option E
    // 8: Correct Answer

    // Basic validation: Must have at least a question and an answer column
    if (fields.length < 9) {
       // Only skip if the line is truly too short (ignoring empty trailing commas)
       if(fields.length < 1 || !fields[0]) {
         // Likely an empty line at end of file
         continue; 
       }
    }

    const questionText = fields[0];
    const correctAnswerRaw = fields[8]; // Column 8 is answer

    if (!questionText) {
      // Skip empty lines
      continue;
    }

    // Extract options from columns 2-6
    const options = getOptionsFromRow(fields);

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