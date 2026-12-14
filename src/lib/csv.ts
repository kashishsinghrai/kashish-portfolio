/**
 * Escapes a single CSV value per RFC 4180 while neutralizing spreadsheet
 * formula injection characters (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  let str = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface CsvMessageRow {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  subject: string | null;
  body: string;
  read: boolean;
  archived: boolean;
}

export function formatMessagesCsv(rows: CsvMessageRow[]): string {
  const header = [
    "ID",
    "Received At",
    "Name",
    "Email",
    "Subject",
    "Message",
    "Read",
    "Archived",
  ].join(",");

  const lines = rows.map((row) =>
    [
      row.id,
      row.createdAt,
      row.name,
      row.email,
      row.subject ?? "",
      row.body,
      row.read ? "Yes" : "No",
      row.archived ? "Yes" : "No",
    ]
      .map(escapeCsvCell)
      .join(","),
  );

  return [header, ...lines].join("\r\n") + "\r\n";
}
