import { readFile } from "node:fs/promises";

import Handlebars from "handlebars";

import type { TemplateContext } from "./types.ts";

const TEMPLATE_ROOT = new URL("../templates/", import.meta.url);

Handlebars.registerHelper("eq", (left: unknown, right: unknown) => left === right);
Handlebars.registerHelper("not", (value: unknown) => !value);

function ensureFinalNewline(content: string): string {
  return content.endsWith("\n") ? content : `${content}\n`;
}

export function renderTemplateString(content: string, context: TemplateContext): string {
  const compiled = Handlebars.compile(content, {
    noEscape: true,
    strict: true,
  });
  return ensureFinalNewline(compiled(context));
}

export async function renderTemplate(
  relativePath: string,
  context: TemplateContext,
): Promise<string> {
  const source = await readFile(new URL(relativePath, TEMPLATE_ROOT), "utf8");
  return renderTemplateString(source, context);
}
