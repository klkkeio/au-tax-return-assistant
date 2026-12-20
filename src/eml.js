'use strict';

const fs = require('node:fs');
const path = require('node:path');

const MAX_EML_BYTES = 25 * 1024 * 1024; // 25 MB safety cap

function decodeQuotedPrintable(input) {
  const unfolded = input.replace(/=\r?\n/g, '');
  const bytes = [];
  for (let i = 0; i < unfolded.length; i += 1) {
    if (unfolded[i] === '=' && i + 2 < unfolded.length && /^[0-9A-Fa-f]{2}$/.test(unfolded.slice(i + 1, i + 3))) {
      bytes.push(Number.parseInt(unfolded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const buf = Buffer.from(unfolded[i], 'utf8');
      for (const b of buf) bytes.push(b);
    }
  }
  return Buffer.from(bytes).toString('utf8');
}

function decodeMimeHeaderWord(value) {
  if (!value) return '';
  return value.replace(/=\?([^?]+)\?([BQ])\?([^?]+)\?=/gi, (_, _charset, enc, text) => {
    try {
      if (enc.toUpperCase() === 'B') {
        return Buffer.from(text, 'base64').toString('utf8');
      }
      return decodeQuotedPrintable(text.replace(/_/g, ' '));
    } catch {
      return text;
    }
  });
}

function stripHtml(html) {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\r?\n\s*\r?\n/g, '\n')
    .trim();
}

function extractHeader(raw, headerName) {
  const unfolded = raw.replace(/\r?\n[ \t]+/g, ' ');
  const rx = new RegExp(`^${headerName}:\\s*(.+)$`, 'im');
  const match = unfolded.match(rx);
  return match ? decodeMimeHeaderWord(match[1].trim()) : '';
}

function extractBodyText(raw) {
  const splitIdx = raw.search(/\r?\n\r?\n/);
  if (splitIdx === -1) return raw.trim();
  const body = raw.slice(splitIdx).trim();

  // Try quoted-printable text/plain part first
  const qpPlain = body.match(
    /Content-Type:\s*text\/plain[^\r\n]*[\s\S]*?Content-Transfer-Encoding:\s*quoted-printable\s*\r?\n\r?\n([\s\S]*?)(?:\r?\n--|$)/i
  );
  if (qpPlain) {
    return decodeQuotedPrintable(qpPlain[1]).trim();
  }

  // Try base64 text/plain or text/html part
  const b64Part = body.match(
    /Content-Type:\s*text\/(plain|html)[^\r\n]*[\s\S]*?Content-Transfer-Encoding:\s*base64\s*\r?\n\r?\n([A-Za-z0-9+/=\r\n]+)/i
  );
  if (b64Part) {
    const decoded = Buffer.from(b64Part[2].replace(/\s+/g, ''), 'base64').toString('utf8');
    return b64Part[1].toLowerCase() === 'html' ? stripHtml(decoded) : decoded.trim();
  }

  // Try quoted-printable text/html part
  const qpHtml = body.match(
    /Content-Type:\s*text\/html[^\r\n]*[\s\S]*?Content-Transfer-Encoding:\s*quoted-printable\s*\r?\n\r?\n([\s\S]*?)(?:\r?\n--|$)/i
  );
  if (qpHtml) {
    return stripHtml(decodeQuotedPrintable(qpHtml[1]));
  }

  // Single-part quoted-printable
  if (/^Content-Transfer-Encoding:\s*quoted-printable/im.test(raw.slice(0, splitIdx))) {
    return stripHtml(decodeQuotedPrintable(body));
  }

  // Single-part base64
  if (/^Content-Transfer-Encoding:\s*base64/im.test(raw.slice(0, splitIdx))) {
    const decoded = Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8');
    return stripHtml(decoded);
  }

  return stripHtml(body);
}

function parseEmlFile(emlPath) {
  const resolved = path.resolve(emlPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`EML file not found: ${resolved}`);
  }
  const stat = fs.lstatSync(resolved);
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw new Error(`Refusing to read non-regular file: ${resolved}`);
  }
  if (stat.size > MAX_EML_BYTES) {
    throw new Error(`EML file exceeds ${MAX_EML_BYTES} byte safety limit: ${resolved}`);
  }

  const raw = fs.readFileSync(resolved, 'utf8');
  const subject = extractHeader(raw, 'Subject');
  const from = extractHeader(raw, 'From');
  const date = extractHeader(raw, 'Date');
  const text = extractBodyText(raw);

  const amounts = Array.from(
    new Set(
      (text.match(/(?:AUD|USD|TWD|NT\$|US\$|A\$|\$)\s*[0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?/g) || []).map((s) =>
        s.trim()
      )
    )
  );
  const invoiceNumberMatch =
    text.match(/(?:發票號碼|Invoice\s*(?:No|Number|#))[:：\s]*([A-Z0-9-]+)/i) || null;
  const invoiceDateMatch =
    text.match(/(?:開立日期|Invoice\s*Date|Date)[:：\s]*(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/i) ||
    null;

  return {
    file: resolved,
    name: path.basename(resolved),
    subject,
    from,
    date,
    invoiceNumber: invoiceNumberMatch ? invoiceNumberMatch[1] : null,
    invoiceDate: invoiceDateMatch ? invoiceDateMatch[1] : null,
    detectedAmounts: amounts,
    textPreview: text.slice(0, 1200),
  };
}

function parseEmlTarget(targetPath) {
  const resolved = path.resolve(targetPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Path not found: ${resolved}`);
  }
  const stat = fs.statSync(resolved);
  if (stat.isFile()) {
    return [parseEmlFile(resolved)];
  }
  const files = fs
    .readdirSync(resolved, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.toLowerCase().endsWith('.eml'))
    .map((d) => path.join(resolved, d.name))
    .sort();
  return files.map(parseEmlFile);
}

module.exports = {
  decodeQuotedPrintable,
  decodeMimeHeaderWord,
  parseEmlFile,
  parseEmlTarget,
};
