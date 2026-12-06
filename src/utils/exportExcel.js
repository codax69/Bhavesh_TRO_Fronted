import writeXlsxFile from 'write-excel-file/browser';

function safeCell(val) {
  if (typeof val === 'number') {
    return { type: Number, value: Number.isFinite(val) ? val : 0 };
  }
  let str = val == null ? '' : String(val);
  // Neutralize Excel formula injection (=, +, -, @, tab, CR).
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return { type: String, value: str };
}

export async function exportRowsToXlsx(rows, sheetName, fileName) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const sheetData = [
    headers.map((h) => ({ value: h, fontWeight: 'bold' })),
    ...rows.map((row) => headers.map((h) => safeCell(row[h]))),
  ];
  await writeXlsxFile(sheetData, { sheet: sheetName }).toFile(fileName);
}
