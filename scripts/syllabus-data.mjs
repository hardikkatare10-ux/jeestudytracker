import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const syllabusDatabase = JSON.parse(
  readFileSync(resolve(projectRoot, 'src', 'data', 'syllabus.json'), 'utf8'),
);
export const syllabusChapters = syllabusDatabase.chapters;

const ids = new Set();
const subjectNames = new Set();
for (const chapter of syllabusChapters) {
  if (
    typeof chapter.id !== 'string' ||
    typeof chapter.name !== 'string' ||
    !['Physics', 'Chemistry', 'Mathematics'].includes(chapter.subject) ||
    !['11', '12'].includes(chapter.classLevel) ||
    typeof chapter.jeeMain !== 'boolean' ||
    typeof chapter.jeeAdvanced !== 'boolean'
  ) {
    throw new Error(`Invalid syllabus chapter definition: ${JSON.stringify(chapter)}`);
  }
  if (ids.has(chapter.id)) throw new Error(`Duplicate syllabus chapter ID "${chapter.id}".`);
  const subjectName = `${chapter.subject}::${chapter.name.trim().toLowerCase()}`;
  if (subjectNames.has(subjectName)) {
    throw new Error(`Duplicate syllabus chapter "${chapter.name}" in ${chapter.subject}.`);
  }
  ids.add(chapter.id);
  subjectNames.add(subjectName);
}

export const syllabusById = new Map(syllabusChapters.map((chapter) => [chapter.id, chapter]));
