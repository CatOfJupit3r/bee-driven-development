import assert from "node:assert/strict";
import test from "node:test";

import { AGENTS_TEMPLATE_PATH, TEMPLATE_DESCRIPTORS } from "../src/catalog.ts";
import { renderTemplate } from "../src/template-engine.ts";
import type { TemplateContext } from "../src/types.ts";

const standaloneContext: TemplateContext = {
  packageName: "bee-driven-development",
  roadmapIntegration: false,
  standalone: true,
};

const roadmapContext: TemplateContext = {
  packageName: "bee-driven-development",
  roadmapIntegration: true,
  standalone: false,
};

test("standalone templates omit roadmap-specific guidance", async () => {
  const paths = [
    AGENTS_TEMPLATE_PATH,
    ...TEMPLATE_DESCRIPTORS
      .filter((descriptor) => !descriptor.guardOnly)
      .map((descriptor) => descriptor.templatePath),
  ];

  for (const templatePath of paths) {
    const rendered = await renderTemplate(templatePath, standaloneContext);
    assert.doesNotMatch(
      rendered,
      /koneko-roadmap-standard|docs\/roadmaps\/|\broadmap\b/i,
      `${templatePath} leaked roadmap-only guidance`,
    );
  }
});

test("roadmap mode renders additional integration guidance", async () => {
  const agentsBlock = await renderTemplate(AGENTS_TEMPLATE_PATH, roadmapContext);
  const hive = await renderTemplate(
    "skills/hive-orchestration/SKILL.md.hbs",
    roadmapContext,
  );
  const audit = await renderTemplate(
    "skills/implementation-audit/SKILL.md.hbs",
    roadmapContext,
  );

  assert.match(agentsBlock, /koneko-roadmap-standard/);
  assert.match(agentsBlock, /docs\/roadmaps\/standard\.md/);
  assert.match(hive, /Roadmap integration/);
  assert.match(audit, /Roadmap completion and archive mode/);
});
