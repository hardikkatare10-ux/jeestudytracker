import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputDirectory = resolve(projectRoot, 'public', 'data', 'question-bank');
const csvColumns = [
  'id',
  'exam',
  'subject',
  'chapter',
  'question_type',
  'question',
  'option_A',
  'option_B',
  'option_C',
  'option_D',
  'correct_option',
  'correct_answer',
  'solution',
  'source_group',
  'is_official_pyq',
  'origin',
];

function parseCsv(text, fileName) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];

    if (inQuotes) {
      if (character === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        inQuotes = false;
      } else {
        field += character;
      }
    } else if (character === '"') {
      inQuotes = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n' || character === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      if (character === '\r' && input[index + 1] === '\n') index += 1;
    } else {
      field += character;
    }
  }

  if (inQuotes) throw new Error(`${fileName}: unterminated quoted CSV field`);
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length === 0) throw new Error(`${fileName}: CSV is empty`);

  const [headers, ...records] = rows;
  const missingColumns = ['id', 'exam', 'subject', 'question', 'option_A', 'option_B', 'option_C', 'option_D', 'correct_option', 'correct_answer', 'solution']
    .filter((column) => !headers.includes(column));
  if (missingColumns.length > 0) {
    throw new Error(`${fileName}: missing required columns: ${missingColumns.join(', ')}`);
  }

  return records
    .filter((record) => !(record.length === 1 && record[0] === ''))
    .map((record, rowIndex) => {
      if (record.length !== headers.length) {
        throw new Error(`${fileName}: row ${rowIndex + 2} has ${record.length} fields; expected ${headers.length}`);
      }
      return Object.fromEntries(headers.map((header, index) => [header, record[index]]));
    });
}

function parseNullableBoolean(value, id) {
  if (value === undefined || value === '') return null;
  if (value.toLowerCase() === 'true') return true;
  if (value.toLowerCase() === 'false') return false;
  throw new Error(`${id}: is_official_pyq must be true, false, or empty`);
}

function normalizeQuestion(row, sourceFile, expectedExam) {
  const chapter = row.chapter || row.topic || '';
  const question = {
    id: row.id,
    exam: row.exam,
    subject: row.subject,
    chapter,
    questionType: row.question_type,
    question: row.question,
    options: {
      A: row.option_A,
      B: row.option_B,
      C: row.option_C,
      D: row.option_D,
    },
    correctOption: row.correct_option,
    correctAnswer: row.correct_answer,
    solution: row.solution,
    sourceGroup: row.source_group || null,
    isOfficialPyq: parseNullableBoolean(row.is_official_pyq, row.id),
    origin: row.origin || null,
  };

  const missingFields = [
    ['id', question.id],
    ['exam', question.exam],
    ['subject', question.subject],
    ['chapter/topic', question.chapter],
    ['question_type', question.questionType],
    ['question', question.question],
    ['correct_option', question.correctOption],
    ['correct_answer', question.correctAnswer],
    ['solution', question.solution],
    ...Object.entries(question.options).map(([key, value]) => [`option_${key}`, value]),
  ]
    .filter(([, value]) => !value || !value.trim())
    .map(([field]) => field);

  if (missingFields.length > 0) {
    throw new Error(`${sourceFile}: ${question.id || 'row'} is missing ${missingFields.join(', ')}`);
  }
  if (question.exam !== expectedExam) {
    throw new Error(`${sourceFile}: ${question.id} has unexpected exam "${question.exam}"`);
  }
  if (!['Physics', 'Chemistry', 'Mathematics'].includes(question.subject)) {
    throw new Error(`${sourceFile}: ${question.id} has unexpected subject "${question.subject}"`);
  }
  if (!['A', 'B', 'C', 'D'].includes(question.correctOption)) {
    throw new Error(`${sourceFile}: ${question.id} has invalid correct_option "${question.correctOption}"`);
  }
  if (question.options[question.correctOption] !== question.correctAnswer) {
    throw new Error(`${sourceFile}: ${question.id} correct_answer does not match its correct option`);
  }

  return question;
}

function escapeCsv(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function toCsv(questions) {
  const records = questions.map((question) => [
    question.id,
    question.exam,
    question.subject,
    question.chapter,
    question.questionType,
    question.question,
    question.options.A,
    question.options.B,
    question.options.C,
    question.options.D,
    question.correctOption,
    question.correctAnswer,
    question.solution,
    question.sourceGroup,
    question.isOfficialPyq,
    question.origin,
  ]);
  return `${csvColumns.join(',')}\r\n${records.map((record) => record.map(escapeCsv).join(',')).join('\r\n')}\r\n`;
}

function writeExports(name, questions) {
  writeFileSync(resolve(outputDirectory, `${name}.json`), `${JSON.stringify(questions, null, 2)}\n`, 'utf8');
  writeFileSync(resolve(outputDirectory, `${name}.csv`), toCsv(questions), 'utf8');
}

const sources = [
  { file: 'all_questions_mains.csv', exam: 'JEE Main' },
  { file: 'all_questions.csv', exam: 'JEE Advanced' },
];
const questionIds = new Set();
const questionsByExam = new Map();

for (const source of sources) {
  const sourcePath = resolve(projectRoot, source.file);
  const rows = parseCsv(readFileSync(sourcePath, 'utf8'), source.file);
  const questions = rows.map((row) => normalizeQuestion(row, source.file, source.exam));
  for (const question of questions) {
    if (questionIds.has(question.id)) throw new Error(`Duplicate question ID: ${question.id}`);
    questionIds.add(question.id);
  }
  questionsByExam.set(source.exam, questions);
}

mkdirSync(outputDirectory, { recursive: true });
const mainQuestions = questionsByExam.get('JEE Main');
const advancedQuestions = questionsByExam.get('JEE Advanced');
const allQuestions = [...mainQuestions, ...advancedQuestions];

writeExports('jee-main', mainQuestions);
writeExports('jee-advanced', advancedQuestions);
writeExports('jee-question-bank', allQuestions);

console.log(`Exported ${mainQuestions.length} JEE Main and ${advancedQuestions.length} JEE Advanced questions to ${outputDirectory}`);
