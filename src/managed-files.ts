export const AGENTS_BLOCK_START = "<!-- bee-driven-development:start -->";
export const AGENTS_BLOCK_END = "<!-- bee-driven-development:end -->";
export const CODEX_BLOCK_START = "# bee-driven-development:agents:start";
export const CODEX_BLOCK_END = "# bee-driven-development:agents:end";

function ensureFinalNewline(content: string): string {
  if (content.length === 0) return "";
  return content.endsWith("\n") ? content : `${content}\n`;
}

export function extractManagedBlock(
  content: string,
  startMarker: string,
  endMarker: string,
): string | null {
  const startIndex = content.indexOf(startMarker);
  if (startIndex === -1) return null;

  const endIndex = content.indexOf(endMarker, startIndex);
  if (endIndex === -1) return null;

  return content.slice(startIndex, endIndex + endMarker.length);
}

export function removeManagedBlock(
  content: string,
  startMarker: string,
  endMarker: string,
): string {
  const startIndex = content.indexOf(startMarker);
  if (startIndex === -1) return ensureFinalNewline(content.trimEnd());

  const endIndex = content.indexOf(endMarker, startIndex);
  if (endIndex === -1) return ensureFinalNewline(content.trimEnd());

  const before = content.slice(0, startIndex);
  let after = content.slice(endIndex + endMarker.length);
  if (before.endsWith("\n") && after.startsWith("\n")) after = after.slice(1);
  return ensureFinalNewline(`${before}${after}`.trimEnd());
}

export function mergeManagedBlock(
  content: string,
  block: string,
  startMarker: string,
  endMarker: string,
): string {
  const current = extractManagedBlock(content, startMarker, endMarker);
  const normalizedBlock = block.trimEnd();

  if (current) {
    return ensureFinalNewline(content.replace(current, normalizedBlock).trimEnd());
  }

  const base = content.trimEnd();
  if (base.length === 0) return `${normalizedBlock}\n`;
  return `${base}\n\n${normalizedBlock}\n`;
}

export function mergeAgentsFile(content: string, block: string): string {
  return mergeManagedBlock(content, block, AGENTS_BLOCK_START, AGENTS_BLOCK_END);
}

export interface CodexConfigMergeResult {
  content: string;
  managedBlock: string | null;
}

export function mergeCodexConfig(content: string): CodexConfigMergeResult {
  const cleaned = removeManagedBlock(content, CODEX_BLOCK_START, CODEX_BLOCK_END).trimEnd();
  const agentsHeader = /^\[agents\]\s*$/m.exec(cleaned);

  if (!agentsHeader || agentsHeader.index === undefined) {
    const managedBlock = [
      CODEX_BLOCK_START,
      "[agents]",
      "max_threads = 6",
      "max_depth = 1",
      CODEX_BLOCK_END,
    ].join("\n");
    const prefix = cleaned.length > 0 ? `${cleaned}\n\n` : "";
    return {
      content: `${prefix}${managedBlock}\n`,
      managedBlock,
    };
  }

  const headerStart = agentsHeader.index;
  const headerLineEnd = cleaned.indexOf("\n", headerStart);
  const insertionPoint = headerLineEnd === -1 ? cleaned.length : headerLineEnd + 1;
  const remainder = cleaned.slice(insertionPoint);
  const nextSection = /(^|\n)\[[^\]\r\n]+\]\s*(?=\r?\n|$)/m.exec(remainder);
  const sectionEnd = nextSection?.index === undefined
    ? cleaned.length
    : insertionPoint + nextSection.index;
  const sectionBody = cleaned.slice(insertionPoint, sectionEnd);

  const additions: string[] = [];
  if (!/^\s*max_threads\s*=/m.test(sectionBody)) additions.push("max_threads = 6");
  if (!/^\s*max_depth\s*=/m.test(sectionBody)) additions.push("max_depth = 1");

  if (additions.length === 0) {
    return {
      content: ensureFinalNewline(cleaned),
      managedBlock: null,
    };
  }

  const managedBlock = [CODEX_BLOCK_START, ...additions, CODEX_BLOCK_END].join("\n");
  const before = cleaned.slice(0, insertionPoint);
  const separator = before.length > 0 && !before.endsWith("\n") ? "\n" : "";
  const after = cleaned.slice(insertionPoint);

  return {
    content: ensureFinalNewline(`${before}${separator}${managedBlock}\n${after}`.trimEnd()),
    managedBlock,
  };
}

export function removeCodexManagedBlock(content: string): string {
  return removeManagedBlock(content, CODEX_BLOCK_START, CODEX_BLOCK_END);
}
