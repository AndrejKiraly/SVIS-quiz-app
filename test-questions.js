const fs = require('fs');

const data = JSON.parse(fs.readFileSync('questions.json', 'utf-8'));

console.log('=== Questions Validation ===');
console.log('Total questions:', data.length);
console.log('Single choice:', data.filter(q => !q.isMultipleChoice).length);
console.log('Multiple choice:', data.filter(q => q.isMultipleChoice).length);

console.log('\n=== First Single Choice Question ===');
const single = data.find(q => !q.isMultipleChoice);
console.log(JSON.stringify(single, null, 2));

console.log('\n=== First Multiple Choice Question ===');
const multiple = data.find(q => q.isMultipleChoice);
console.log(JSON.stringify(multiple, null, 2));

console.log('\n=== Validation Checks ===');
const issues = [];
data.forEach((q, idx) => {
    if (!q.question) issues.push(`Question ${idx}: Missing question text`);
    if (!q.options || q.options.length === 0) issues.push(`Question ${idx}: Missing options`);
    if (!q.correctAnswer) issues.push(`Question ${idx}: Missing correct answer`);
});

if (issues.length === 0) {
    console.log('✓ All questions are valid!');
} else {
    console.log('Issues found:');
    issues.forEach(issue => console.log(' - ' + issue));
}
