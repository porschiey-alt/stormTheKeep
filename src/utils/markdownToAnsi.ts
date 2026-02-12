/**
 * Markdown to ANSI converter for terminal rendering
 * Converts markdown syntax to ANSI escape codes for xterm display
 */

// ANSI escape codes
const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  italic: '\x1b[3m',
  underline: '\x1b[4m',
  inverse: '\x1b[7m',
  strikethrough: '\x1b[9m',
  // Colors
  black: '\x1b[30m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  // Bright colors
  brightBlack: '\x1b[90m',
  brightRed: '\x1b[91m',
  brightGreen: '\x1b[92m',
  brightYellow: '\x1b[93m',
  brightBlue: '\x1b[94m',
  brightMagenta: '\x1b[95m',
  brightCyan: '\x1b[96m',
  brightWhite: '\x1b[97m',
  // Background colors
  bgBlack: '\x1b[40m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
  bgBlue: '\x1b[44m',
  bgMagenta: '\x1b[45m',
  bgCyan: '\x1b[46m',
  bgWhite: '\x1b[47m',
};

/**
 * Convert markdown text to ANSI-formatted terminal output
 */
export function markdownToAnsi(markdown: string): string {
  if (!markdown) return '';

  let result = markdown;

  // Use unique placeholders that won't be matched by markdown patterns
  // Using \x00 (null char) as delimiter since it won't appear in normal text
  const PLACEHOLDER_PREFIX = '\x00\x01';
  const PLACEHOLDER_SUFFIX = '\x01\x00';

  // Process code blocks first (to protect them from other transformations)
  const codeBlocks: string[] = [];
  result = result.replace(/```[\s\S]*?```/g, (match) => {
    const index = codeBlocks.length;
    codeBlocks.push(match);
    return `${PLACEHOLDER_PREFIX}CODEBLOCK${index}${PLACEHOLDER_SUFFIX}`;
  });

  // Process inline code
  const inlineCodes: string[] = [];
  result = result.replace(/`([^`]+)`/g, (_, code) => {
    const index = inlineCodes.length;
    inlineCodes.push(code);
    return `${PLACEHOLDER_PREFIX}INLINECODE${index}${PLACEHOLDER_SUFFIX}`;
  });

  // Headers (# ## ### etc.) - must be at start of line
  result = result.replace(/^(#{1,6})\s+(.+)$/gm, (_, hashes, text) => {
    const level = hashes.length;
    const colors = [
      ANSI.brightCyan + ANSI.bold,      // H1
      ANSI.brightYellow + ANSI.bold,    // H2
      ANSI.brightGreen + ANSI.bold,     // H3
      ANSI.brightBlue + ANSI.bold,      // H4
      ANSI.brightMagenta + ANSI.bold,   // H5
      ANSI.cyan + ANSI.bold,            // H6
    ];
    const color = colors[Math.min(level - 1, 5)];
    return `${color}${text}${ANSI.reset}`;
  });

  // Tables - convert to formatted terminal tables
  // Process BEFORE inline formatting so cells still contain raw markdown
  result = processMarkdownTables(result);

  // Bold **text** or __text__
  result = result.replace(/\*\*([^*]+)\*\*/g, `${ANSI.bold}$1${ANSI.reset}`);
  result = result.replace(/__([^_]+)__/g, `${ANSI.bold}$1${ANSI.reset}`);

  // Italic *text* or _text_ (but not inside words or immediately after placeholder prefix)
  result = result.replace(/(?<!\w|\x00\x01)\*([^*]+)\*(?!\w)/g, `${ANSI.italic}$1${ANSI.reset}`);
  result = result.replace(/(?<!\w|\x00\x01)_([^_]+)_(?!\w)/g, `${ANSI.italic}$1${ANSI.reset}`);

  // Strikethrough ~~text~~
  result = result.replace(/~~([^~]+)~~/g, `${ANSI.strikethrough}$1${ANSI.reset}`);

  // Links [text](url) - show text in cyan with underline, url in dim
  result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g,
    `${ANSI.cyan}${ANSI.underline}$1${ANSI.reset} ${ANSI.dim}($2)${ANSI.reset}`);

  // Horizontal rules --- or *** or ___
  result = result.replace(/^(-{3,}|\*{3,}|_{3,})$/gm, (match) =>
    `${ANSI.dim}${'─'.repeat(match.length)}${ANSI.reset}`);

  // Blockquotes > text
  result = result.replace(/^>\s*(.*)$/gm,
    `${ANSI.dim}│${ANSI.reset} ${ANSI.italic}$1${ANSI.reset}`);

  // Unordered lists - * +
  result = result.replace(/^(\s*)[-*+]\s+(.+)$/gm,
    `$1${ANSI.yellow}•${ANSI.reset} $2`);

  // Ordered lists 1. 2. etc.
  result = result.replace(/^(\s*)(\d+)\.\s+(.+)$/gm,
    `$1${ANSI.yellow}$2.${ANSI.reset} $3`);

  // Task lists - [ ] and - [x]
  result = result.replace(/^(\s*)[-*+]\s+\[\s*\]\s+(.+)$/gm,
    `$1${ANSI.dim}☐${ANSI.reset} $2`);
  result = result.replace(/^(\s*)[-*+]\s+\[x\]\s+(.+)$/gim,
    `$1${ANSI.green}☑${ANSI.reset} $2`);

  // Restore inline code with styling
  inlineCodes.forEach((code, index) => {
    result = result.replace(
      `${PLACEHOLDER_PREFIX}INLINECODE${index}${PLACEHOLDER_SUFFIX}`,
      `${ANSI.bgBlack}${ANSI.brightWhite}${code}${ANSI.reset}`
    );
  });

  // Restore code blocks with styling
  codeBlocks.forEach((block, index) => {
    const formatted = formatCodeBlock(block);
    result = result.replace(`${PLACEHOLDER_PREFIX}CODEBLOCK${index}${PLACEHOLDER_SUFFIX}`, formatted);
  });

  return result;
}

/**
 * Apply inline markdown formatting (bold, italic, strikethrough) to text.
 * Used within table cells so that formatting is applied before the table
 * structure is assembled.
 */
function applyInlineFormatting(text: string): string {
  let result = text;
  // Bold **text** or __text__
  result = result.replace(/\*\*([^*]+)\*\*/g, `${ANSI.bold}$1${ANSI.reset}`);
  result = result.replace(/__([^_]+)__/g, `${ANSI.bold}$1${ANSI.reset}`);
  // Italic *text* or _text_ (not inside words)
  result = result.replace(/(?<!\w)\*([^*]+)\*(?!\w)/g, `${ANSI.italic}$1${ANSI.reset}`);
  result = result.replace(/(?<!\w)_([^_]+)_(?!\w)/g, `${ANSI.italic}$1${ANSI.reset}`);
  // Strikethrough ~~text~~
  result = result.replace(/~~([^~]+)~~/g, `${ANSI.strikethrough}$1${ANSI.reset}`);
  return result;
}

/**
 * Process markdown tables and convert to formatted terminal output
 */
function processMarkdownTables(text: string): string {
  const lines = text.split('\n');
  const result: string[] = [];
  let tableLines: string[] = [];
  let inTable = false;

  for (const line of lines) {
    const isTableRow = /^\s*\|.*\|\s*$/.test(line);

    if (isTableRow) {
      if (!inTable) {
        inTable = true;
        tableLines = [];
      }
      tableLines.push(line);
    } else {
      if (inTable) {
        // End of table, process it
        result.push(...formatTable(tableLines));
        tableLines = [];
        inTable = false;
      }
      result.push(line);
    }
  }

  // Handle table at end of text
  if (inTable && tableLines.length > 0) {
    result.push(...formatTable(tableLines));
  }

  return result.join('\n');
}

/**
 * Format a markdown table into terminal-friendly output
 */
function formatTable(tableLines: string[]): string[] {
  if (tableLines.length < 2) return tableLines;

  // Parse table cells
  const rows: string[][] = [];
  let separatorIndex = -1;

  for (let i = 0; i < tableLines.length; i++) {
    const line = tableLines[i];
    
    // Check if this is the separator row (|---|---|)
    // Must contain only pipes, colons, dashes, and whitespace
    if (/^\s*\|[\s:-]+\|\s*$/.test(line) && /^[\s|:-]+$/.test(line)) {
      separatorIndex = i;
      continue; // Skip separator row
    }

    // Parse cells and apply inline markdown formatting (bold, italic, etc.)
    const cells = line
      .split('|')
      .slice(1, -1) // Remove empty first and last from split
      .map(cell => applyInlineFormatting(cell.trim()));
    
    rows.push(cells);
  }

  if (rows.length === 0) return tableLines;

  // Calculate column widths
  const colCount = Math.max(...rows.map(r => r.length));
  const colWidths: number[] = new Array(colCount).fill(0);

  for (const row of rows) {
    for (let i = 0; i < row.length; i++) {
      // Strip ANSI codes when calculating width
      const plainText = row[i].replace(/\x1b\[[0-9;]*m/g, '');
      colWidths[i] = Math.max(colWidths[i], plainText.length);
    }
  }

  // Build formatted table
  const result: string[] = [];
  // Total width calculation: sum of column widths + spaces around each column (2 per column) + pipes between and at ends
  // Example for 2 cols: | col1 | col2 | = (col1_width + col2_width) + (2*2) + 3 pipes
  const totalWidth = colWidths.reduce((a, b) => a + b, 0) + (colCount * 2) + (colCount + 1);

  // Top border (exclude corner characters)
  result.push(`${ANSI.dim}┌${'─'.repeat(totalWidth - 2)}┐${ANSI.reset}`);

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    const isHeader = separatorIndex !== -1 && rowIndex === 0;

    // Build row content
    let rowStr = `${ANSI.dim}│${ANSI.reset}`;
    for (let i = 0; i < colCount; i++) {
      const cell = row[i] || '';
      const plainText = cell.replace(/\x1b\[[0-9;]*m/g, '');
      const padding = colWidths[i] - plainText.length;
      
      if (isHeader) {
        rowStr += ` ${ANSI.bold}${ANSI.brightWhite}${cell}${' '.repeat(padding)}${ANSI.reset} ${ANSI.dim}│${ANSI.reset}`;
      } else {
        rowStr += ` ${cell}${' '.repeat(padding)} ${ANSI.dim}│${ANSI.reset}`;
      }
    }
    result.push(rowStr);

    // Separator after header
    if (isHeader) {
      let sepStr = `${ANSI.dim}├`;
      for (let i = 0; i < colCount; i++) {
        sepStr += '─'.repeat(colWidths[i] + 2);
        sepStr += i < colCount - 1 ? '┼' : '┤';
      }
      result.push(`${sepStr}${ANSI.reset}`);
    }
  }

  // Bottom border
  result.push(`${ANSI.dim}└${'─'.repeat(totalWidth - 2)}┘${ANSI.reset}`);

  return result;
}

/**
 * Format a code block with syntax highlighting hints
 * Widths are calculated dynamically based on content length
 */
function formatCodeBlock(block: string): string {
  // Extract language and code
  const match = block.match(/```(\w*)\n?([\s\S]*?)```/);
  if (!match) return block;

  const [, language, code] = match;
  const lines = code.trim().split('\n');
  
  // Calculate dynamic width based on longest line (with reasonable min/max)
  const maxLineLength = Math.max(...lines.map(line => line.length), language?.length || 0);
  const borderWidth = Math.min(Math.max(maxLineLength + 4, 40), 120); // Min 40, max 120 chars

  const result: string[] = [];
  
  // Header with language
  if (language) {
    const langLabel = ` ${language} `;
    const remainingWidth = borderWidth - langLabel.length - 2; // -2 for "┌─"
    result.push(`${ANSI.dim}┌─${ANSI.cyan}${langLabel}${ANSI.dim}${'─'.repeat(Math.max(0, remainingWidth))}┐${ANSI.reset}`);
  } else {
    result.push(`${ANSI.dim}┌${'─'.repeat(borderWidth)}┐${ANSI.reset}`);
  }

  // Code lines
  for (const line of lines) {
    result.push(`${ANSI.dim}│${ANSI.reset} ${ANSI.brightWhite}${line}${ANSI.reset}`);
  }

  // Footer
  result.push(`${ANSI.dim}└${'─'.repeat(borderWidth)}┘${ANSI.reset}`);

  return result.join('\n');
}

/**
 * Check if text contains markdown that should be rendered
 */
export function containsMarkdown(text: string): boolean {
  // Check for common markdown patterns
  const markdownPatterns = [
    /^#{1,6}\s+/m,           // Headers
    /\*\*[^*]+\*\*/,         // Bold
    /\*[^*]+\*/,             // Italic
    /`[^`]+`/,               // Inline code
    /```[\s\S]*?```/,        // Code blocks
    /^\s*[-*+]\s+/m,         // Unordered lists
    /^\s*\d+\.\s+/m,         // Ordered lists
    /^\s*\|.*\|\s*$/m,       // Tables
    /\[([^\]]+)\]\(([^)]+)\)/, // Links
    /^>\s+/m,                // Blockquotes
  ];

  return markdownPatterns.some(pattern => pattern.test(text));
}

export default markdownToAnsi;
