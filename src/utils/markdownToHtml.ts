/**
 * Markdown to HTML converter for chat rendering
 * Converts markdown syntax to HTML for rich display in the chat interface
 */

/**
 * Escape HTML special characters to prevent XSS
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Use unique placeholders for protected content
const PLACEHOLDER_PREFIX = '\x00\x01';
const PLACEHOLDER_SUFFIX = '\x01\x00';

/**
 * Convert markdown text to HTML
 */
export function markdownToHtml(markdown: string): string {
  if (!markdown) return '';

  let result = markdown;

  // Store all HTML blocks that need protection from escaping
  const protectedBlocks: string[] = [];

  const protectHtml = (html: string): string => {
    const index = protectedBlocks.length;
    protectedBlocks.push(html);
    return `${PLACEHOLDER_PREFIX}BLOCK${index}${PLACEHOLDER_SUFFIX}`;
  };

  // Helper to restore protected blocks in a string
  const restoreBlocks = (text: string): string => {
    let result = text;
    protectedBlocks.forEach((block, index) => {
      result = result.replace(new RegExp(`${PLACEHOLDER_PREFIX}BLOCK${index}${PLACEHOLDER_SUFFIX}`, 'g'), block);
    });
    return result;
  };

  // Process code blocks first (to protect them from other transformations)
  result = result.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, language, code) => {
    const escapedCode = escapeHtml(code.trim());
    const langClass = language ? ` class="language-${language}"` : '';
    const langLabel = language ? `<div class="code-language">${language}</div>` : '';
    return protectHtml(
      `<div class="code-block">${langLabel}<pre><code${langClass}>${escapedCode}</code></pre></div>`
    );
  });

  // Process inline code - store them but we'll need to handle them specially in tables
  const inlineCodeMap: Map<string, string> = new Map();
  result = result.replace(/`([^`]+)`/g, (_, code) => {
    const html = `<code class="inline-code">${escapeHtml(code)}</code>`;
    const placeholder = protectHtml(html);
    inlineCodeMap.set(placeholder, html);
    return placeholder;
  });

  // Process tables with special handling for inline code
  result = processMarkdownTables(result, protectHtml, restoreBlocks);

  // Now escape HTML in the remaining text (but not in our placeholders)
  result = result.split(/(\x00\x01BLOCK\d+\x01\x00)/g).map((part) => {
    if (part.startsWith(PLACEHOLDER_PREFIX) && part.endsWith(PLACEHOLDER_SUFFIX)) {
      return part; // Keep placeholders intact
    }
    return escapeHtml(part);
  }).join('');

  // Headers (# ## ### etc.) - must be at start of line
  result = result.replace(/^(#{1,6})\s+(.+)$/gm, (_, hashes, text) => {
    const level = hashes.length;
    return `<h${level} class="md-h${level}">${text}</h${level}>`;
  });

  // Bold **text** or __text__
  result = result.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  result = result.replace(/__([^_]+)__/g, '<strong>$1</strong>');

  // Italic *text* or _text_ (but not inside words)
  result = result.replace(/(?<!\w)\*([^*]+)\*(?!\w)/g, '<em>$1</em>');
  result = result.replace(/(?<!\w)_([^_]+)_(?!\w)/g, '<em>$1</em>');

  // Strikethrough ~~text~~
  result = result.replace(/~~([^~]+)~~/g, '<del>$1</del>');

  // Links [text](url)
  result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, 
    '<a href="$2" target="_blank" rel="noopener noreferrer" class="md-link">$1</a>');

  // Horizontal rules --- or *** or ___
  result = result.replace(/^(-{3,}|\*{3,}|_{3,})$/gm, '<hr class="md-hr" />');

  // Blockquotes > text
  result = result.replace(/^&gt;\s*(.*)$/gm, '<blockquote class="md-blockquote">$1</blockquote>');
  // Merge consecutive blockquotes
  result = result.replace(/<\/blockquote>\n<blockquote class="md-blockquote">/g, '\n');

  // Task lists - [ ] and - [x] (must come before regular lists)
  result = result.replace(/^(\s*)[-*+]\s+\[\s*\]\s+(.+)$/gm, 
    '$1<div class="md-task"><span class="md-checkbox unchecked">☐</span> $2</div>');
  result = result.replace(/^(\s*)[-*+]\s+\[x\]\s+(.+)$/gim, 
    '$1<div class="md-task"><span class="md-checkbox checked">☑</span> $2</div>');

  // Unordered lists - * +
  result = result.replace(/^(\s*)[-*+]\s+(.+)$/gm, '$1<li class="md-li">$2</li>');
  // Wrap consecutive li items in ul
  result = result.replace(/((?:<li class="md-li">.*<\/li>\n?)+)/g, '<ul class="md-ul">$1</ul>');

  // Ordered lists 1. 2. etc.
  result = result.replace(/^(\s*)(\d+)\.\s+(.+)$/gm, '$1<li class="md-li-ordered" value="$2">$3</li>');
  // Wrap consecutive ordered li items in ol
  result = result.replace(/((?:<li class="md-li-ordered".*<\/li>\n?)+)/g, '<ol class="md-ol">$1</ol>');

  // Convert line breaks to <br> for paragraphs (but not after block elements)
  result = result.replace(/\n(?!<)/g, '<br />\n');
  
  // Clean up excessive breaks after block elements
  result = result.replace(/<\/h([1-6])><br \/>/g, '</h$1>');
  result = result.replace(/<\/ul><br \/>/g, '</ul>');
  result = result.replace(/<\/ol><br \/>/g, '</ol>');
  result = result.replace(/<\/blockquote><br \/>/g, '</blockquote>');
  result = result.replace(/<hr class="md-hr" \/><br \/>/g, '<hr class="md-hr" />');
  result = result.replace(/<\/table><br \/>/g, '</table>');
  result = result.replace(/<\/div><br \/>/g, '</div>');

  // Restore all protected blocks
  result = restoreBlocks(result);

  return result;
}

/**
 * Process markdown tables and convert to HTML with protection
 * 
 * @param text - The text to process
 * @param protectHtml - Function to protect HTML from escaping
 * @param restoreBlocks - Function to restore protected blocks (for inline code in cells)
 */
function processMarkdownTables(
  text: string, 
  protectHtml: (html: string) => string,
  restoreBlocks: (text: string) => string
): string {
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
        // End of table, process it and protect the HTML
        result.push(protectHtml(formatTable(tableLines, restoreBlocks)));
        tableLines = [];
        inTable = false;
      }
      result.push(line);
    }
  }

  // Handle table at end of text
  if (inTable && tableLines.length > 0) {
    result.push(protectHtml(formatTable(tableLines, restoreBlocks)));
  }

  return result.join('\n');
}

/**
 * Format a markdown table into HTML
 * 
 * @param tableLines - Array of table row strings
 * @param restoreBlocks - Function to restore protected blocks (for inline code in cells)
 */
/**
 * Apply inline markdown formatting (bold, italic, strikethrough) to text,
 * returning HTML. Used within table cells so formatting is applied before
 * the table HTML is protected from further processing.
 */
function applyInlineFormattingHtml(text: string): string {
  let result = text;
  // Bold **text** or __text__
  result = result.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  result = result.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  // Italic *text* or _text_ (not inside words)
  result = result.replace(/(?<!\w)\*([^*]+)\*(?!\w)/g, '<em>$1</em>');
  result = result.replace(/(?<!\w)_([^_]+)_(?!\w)/g, '<em>$1</em>');
  // Strikethrough ~~text~~
  result = result.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return result;
}

function formatTable(tableLines: string[], restoreBlocks: (text: string) => string): string {
  if (tableLines.length < 2) return tableLines.join('\n');

  // Parse table cells
  const rows: string[][] = [];
  let separatorIndex = -1;

  for (let i = 0; i < tableLines.length; i++) {
    const line = tableLines[i];
    
    // Check if this is the separator row (|---|---|)
    if (/^\s*\|[\s:-]+\|\s*$/.test(line) && /^[\s|:-]+$/.test(line)) {
      separatorIndex = i;
      continue;
    }

    // Parse cells
    const cells = line
      .split('|')
      .slice(1, -1)
      .map(cell => cell.trim());
    
    rows.push(cells);
  }

  if (rows.length === 0) return tableLines.join('\n');

  // Build HTML table
  let html = '<table class="md-table">';
  
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    const isHeader = separatorIndex !== -1 && rowIndex === 0;
    
    if (isHeader) {
      html += '<thead><tr>';
      for (const cell of row) {
        // Restore any inline code blocks in the cell, then escape the rest
        const restoredCell = restoreBlocks(cell);
        // If cell contains restored HTML (from inline code), don't escape it
        // Otherwise escape it
        const hasHtml = restoredCell.includes('<code') || restoredCell.includes('<');
        const cellContent = hasHtml ? restoredCell : escapeHtml(restoredCell);
        // Apply inline markdown formatting (bold, italic, strikethrough) within cell
        html += `<th>${applyInlineFormattingHtml(cellContent)}</th>`;
      }
      html += '</tr></thead><tbody>';
    } else {
      html += '<tr>';
      for (const cell of row) {
        // Restore any inline code blocks in the cell
        const restoredCell = restoreBlocks(cell);
        const hasHtml = restoredCell.includes('<code') || restoredCell.includes('<');
        const cellContent = hasHtml ? restoredCell : escapeHtml(restoredCell);
        // Apply inline markdown formatting (bold, italic, strikethrough) within cell
        html += `<td>${applyInlineFormattingHtml(cellContent)}</td>`;
      }
      html += '</tr>';
    }
  }
  
  if (separatorIndex !== -1) {
    html += '</tbody>';
  }
  html += '</table>';

  return html;
}

/**
 * Check if text contains markdown that should be rendered
 */
export function containsMarkdown(text: string): boolean {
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

export default markdownToHtml;
