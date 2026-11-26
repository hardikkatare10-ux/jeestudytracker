# JEE Question Bank Exports

The CSV source files at the project root are normalized into CSV and JSON files here:

- `jee-main.csv` and `jee-main.json`
- `jee-advanced.csv` and `jee-advanced.json`
- `jee-question-bank.csv` and `jee-question-bank.json` (both exams)

Each JSON file is an array of question records. Each record contains `id`, `exam`, `subject`, `chapter`, `questionType`, `question`, `options` (`A`–`D`), `correctOption`, `correctAnswer`, `solution`, `sourceGroup`, `isOfficialPyq`, and `origin`. CSV files use snake_case headers and separate `option_A` through `option_D` columns. For Advanced, the source `topic` is mapped to `chapter`; source wording and answer/solution text are otherwise retained.

The Main source rows are marked `isOfficialPyq: false` and identify themselves as generated practice questions. The Advanced source does not provide an official-PYQ flag, so its value is `null`; its `sourceGroup` is retained without claiming official status.

The app loads the combined JSON and selects an exam on demand with `loadQuestionBank` from `src/data/questionBank.ts`. To regenerate the exports after changing either root CSV, run `npm run build:question-bank`.
