import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyQuestion } from './question-chapter-map.mjs';
import { parseCsv, stringifyCsv } from './question-bank-utils.mjs';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sources = [
  { file: 'all_questions_mains.csv', exam: 'JEE Main', labelColumn: 'chapter' },
  { file: 'all_questions.csv', exam: 'JEE Advanced', labelColumn: 'topic' },
];
let totalMapped = 0;

for (const source of sources) {
  const filePath = resolve(projectRoot, source.file);
  const { headers, records } = parseCsv(readFileSync(filePath, 'utf8'), source.file);
  const labelIndex = headers.indexOf(source.labelColumn);
  if (labelIndex < 0) throw new Error(`${source.file}: missing "${source.labelColumn}" column.`);
  const chapterIdIndex = headers.indexOf('chapter_id');
  if (chapterIdIndex < 0) headers.splice(labelIndex + 1, 0, 'chapter_id');

  const mappedRecords = records.map((row) => {
    if (row.exam !== source.exam) {
      throw new Error(`${source.file}: ${row.id} has unexpected exam "${row.exam}".`);
    }
    const mappedChapter = classifyQuestion(row);
    if (mappedChapter.subject !== row.subject) {
      throw new Error(`${row.id} mapped to a chapter in the wrong subject.`);
    }
    row[source.labelColumn] = mappedChapter.name;
    row.chapter_id = mappedChapter.id;
    return row;
  });

  writeFileSync(filePath, stringifyCsv(headers, mappedRecords), 'utf8');
  totalMapped += mappedRecords.length;
  console.log(`Mapped ${mappedRecords.length} ${source.exam} questions in ${source.file}.`);
}

console.log(`Mapped ${totalMapped} questions to individual syllabus chapters.`);
