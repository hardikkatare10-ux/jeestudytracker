export function parseCsv(text, fileName) {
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
  const parsedRecords = records
    .filter((record) => !(record.length === 1 && record[0] === ''))
    .map((record, rowIndex) => {
      if (record.length !== headers.length) {
        throw new Error(
          `${fileName}: row ${rowIndex + 2} has ${record.length} fields; expected ${headers.length}`,
        );
      }
      return Object.fromEntries(headers.map((header, index) => [header, record[index]]));
    });
  return { headers, records: parsedRecords };
}

export function stringifyCsv(headers, records) {
  const escape = (value) => {
    const text = value === null || value === undefined ? '' : String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return `${headers.join(',')}\r\n${records
    .map((record) => headers.map((header) => escape(record[header])).join(','))
    .join('\r\n')}\r\n`;
}
