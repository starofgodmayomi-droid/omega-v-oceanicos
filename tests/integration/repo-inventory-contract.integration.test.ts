import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const root = process.cwd();
const read = (path: string): string => readFileSync(join(root, path), 'utf8');
const workspaceYaml = read('pnpm-workspace.yaml');
const inventory = read('docs/REPO_INVENTORY.md');
const rootPackage = JSON.parse(read('package.json')) as {
  scripts: Record<string, string>;
};
const apiPackage = JSON.parse(read('apps/api/package.json')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const workspacePaths = Array.from(
  workspaceYaml.matchAll(/^\s*-\s*['"]?([^'"\s]+)['"]?\s*$/gm),
  (match) => match[1]
);
const packagePaths = workspacePaths.filter((path) => path.startsWith('packages/'));
const appPaths = workspacePaths.filter((path) => path.startsWith('apps/'));
const packageRows = packagePaths.map((path) => {
  const manifest = JSON.parse(read(join(path, 'package.json'))) as { name: string };
  return { path: path.slice('packages/'.length), name: manifest.name };
});
const apiWorkspaceNames = new Set(
  Object.entries({ ...apiPackage.dependencies, ...apiPackage.devDependencies })
    .filter(([, version]) => version.startsWith('workspace:'))
    .map(([name]) => name)
);
const apiDeclaredRows = packageRows.filter((row) => apiWorkspaceNames.has(row.name));
const workspaceOnlyRows = packageRows.filter((row) => !apiWorkspaceNames.has(row.name));

const section = (heading: string): string => {
  const start = inventory.indexOf(`## ${heading}`);
  assert.notEqual(start, -1, `inventory section must exist: ${heading}`);
  const end = inventory.indexOf('\n## ', start + 1);
  return inventory.slice(start, end === -1 ? undefined : end);
};

const tableRows = (text: string): string[] =>
  Array.from(text.matchAll(/^\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|/gm), (match) =>
    `${match[1]}\t${match[2]}`
  ).sort();

const packageRowsAsStrings = (rows: Array<{ path: string; name: string }>): string[] =>
  rows.map((row) => `${row.path}\t${row.name}`).sort();

type ReadmeImage = { alt: string; destination: string };

const normalizeReferenceLabel = (label: string): string =>
  label.trim().replace(/[ \t]+/g, ' ').toLowerCase();

const extractMarkdownImages = (markdown: string): ReadmeImage[] => {
  const references = new Map<string, string>();
  for (const match of markdown.matchAll(
    /^[ \t]{0,3}\[([^\]\n]+)\]:[ \t]*(?:<([^>\n]+)>|(\S+))(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'|\([^\)\n]*\)))?[ \t]*$/gm
  )) {
    references.set(normalizeReferenceLabel(match[1]), match[2] ?? match[3]);
  }

  const inlineImages = Array.from(
    markdown.matchAll(/!\[([^\]]*)\]\(\s*(?:<([^>\n]+)>|([^\s)]+))(?:[ \t]+[^)]*)?\s*\)/g),
    (match) => ({ alt: match[1].trim(), destination: match[2] ?? match[3] })
  );
  const referenceImages = Array.from(
    markdown.matchAll(/!\[([^\]]*)\](?:[ \t]*\[([^\]]*)\])?/g),
    (match) => {
      const next = markdown.slice((match.index ?? 0) + match[0].length);
      if (/^[ \t]*\(/.test(next)) return null;
      const label = normalizeReferenceLabel(match[2] || match[1]);
      return { alt: match[1].trim(), destination: references.get(label) ?? '' };
    }
  ).filter((image): image is ReadmeImage => image !== null);

  return [...inlineImages, ...referenceImages];
};

const extractHtmlImages = (markup: string): ReadmeImage[] =>
  Array.from(markup.matchAll(/<img\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi), ([tag]) => {
    const attributeText = tag.match(/^<img\b([\s\S]*?)\/?>$/i)?.[1] ?? '';
    const attributes = new Map<string, string>();
    for (const match of attributeText.matchAll(
      /([^\s=/>]+)(?:[ \t]*=[ \t]*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g
    )) {
      const name = match[1].toLowerCase();
      if (!attributes.has(name)) {
        attributes.set(name, (match[2] ?? match[3] ?? match[4] ?? '').trim());
      }
    }
    return {
      alt: attributes.get('alt') ?? '',
      destination: attributes.get('src') ?? '',
    };
  });

test('README image parser handles reference-style Markdown images', () => {
  const images = extractMarkdownImages(
    [
      '![Explicit][Brand Logo]',
      '![Collapsed][]',
      '![Shortcut]',
      '',
      '[brand logo]: assets/brand.svg',
      '[collapsed]: assets/collapsed.svg',
      '[shortcut]: <assets/shortcut logo.svg>',
    ].join('\n')
  );

  assert.deepEqual(images, [
    { alt: 'Explicit', destination: 'assets/brand.svg' },
    { alt: 'Collapsed', destination: 'assets/collapsed.svg' },
    { alt: 'Shortcut', destination: 'assets/shortcut logo.svg' },
  ]);
});

test('README HTML image parser reads real attributes, not quoted lookalikes', () => {
  const images = extractHtmlImages(
    [
      '<img title="alt=deceptive src=assets/hidden.svg">',
      '<img title="quoted > remains inside" alt="Real alt" src="assets/real.svg">',
      '<img alt=Plain src=assets/plain.svg>',
      '<img alt="" alt="Later alt" src="assets/first.svg" src="assets/later.svg">',
    ].join('\n')
  );

  assert.deepEqual(images, [
    { alt: '', destination: '' },
    { alt: 'Real alt', destination: 'assets/real.svg' },
    { alt: 'Plain', destination: 'assets/plain.svg' },
    { alt: '', destination: 'assets/first.svg' },
  ]);
});

test('inventory API-declared and workspace-only tables match current manifests', () => {
  const workspaceNames = new Set(packageRows.map((row) => row.name));
  assert.deepEqual([...apiWorkspaceNames].filter((name) => !workspaceNames.has(name)), []);
  assert.deepEqual(
    tableRows(section('API-DECLARED — workspace + direct API dependency')),
    packageRowsAsStrings(apiDeclaredRows)
  );
  assert.deepEqual(
    tableRows(section('WORKSPACE-ONLY — workspace member, no direct API dependency')),
    packageRowsAsStrings(workspaceOnlyRows)
  );
  assert.deepEqual(
    [...apiDeclaredRows, ...workspaceOnlyRows].map((row) => `${row.path}\t${row.name}`).sort(),
    packageRowsAsStrings(packageRows)
  );
});

test('README images have alt text and local targets resolve to files', () => {
  const readme = read('README.md');
  const markdownImages = extractMarkdownImages(readme);
  const htmlImages = extractHtmlImages(readme);
  const images = [...markdownImages, ...htmlImages];
  const localImages = images.filter(
    ({ destination }) => !/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(destination)
  );

  assert.ok(images.length > 0, 'README should include at least one image');
  assert.ok(localImages.length > 0, 'README should include at least one local image');
  for (const { alt, destination } of images) {
    assert.ok(alt.length > 0, `README image must have alt text: ${destination}`);
    assert.ok(destination.length > 0, `README image must resolve to a target: ${alt}`);
  }
  for (const { destination } of localImages) {
    const target = destination.replace(/^<|>$/g, '').split(/[?#]/, 1)[0].replace(/^\/+/, '');
    assert.doesNotThrow(() => read(target), `README image target must exist: ${destination}`);
  }
});

test('inventory summary counts and app membership match workspace declarations', () => {
  const workspaceMemberCount = packagePaths.length + appPaths.length;
  assert.ok(
    inventory.includes(
      `| Workspace members | ${workspaceMemberCount} (${packagePaths.length} packages + ${appPaths.length} apps) |`
    )
  );
  assert.ok(inventory.includes(`| API-declared | ${apiDeclaredRows.length} packages |`));
  assert.ok(inventory.includes(`| Workspace-only | ${workspaceOnlyRows.length} packages |`));
  assert.deepEqual(appPaths.sort(), ['apps/api', 'apps/web']);
  assert.match(inventory, /The workspace also includes the `apps\/api` and `apps\/web` applications\./);
});

test('source-only examples do not misclassify current workspace packages', () => {
  const sourceOnlyExamples =
    section('SOURCE-ONLY / STUB — on disk, off workspace').split('\n\n')[1] ?? '';
  assert.match(sourceOnlyExamples, /examples, not an exhaustive package list/);
  for (const row of packageRows) {
    assert.ok(
      !sourceOnlyExamples.includes(`\`${row.path}\``),
      `workspace package ${row.path} must not appear in source-only examples`
    );
  }
});

test('inventory contract is part of both explicit root test suites', () => {
  const testPath = './tests/integration/repo-inventory-contract.integration.test.ts';
  for (const script of ['test', 'test:e2e']) {
    assert.ok(rootPackage.scripts[script]?.includes(testPath), `${script} must run ${testPath}`);
  }
});

test('inventory keeps the two root ledgers distinct', () => {
  const ledgers = section('Root ledgers — two files, not one memory');
  assert.match(ledgers, /kai_ledger\.json/);
  assert.match(ledgers, /kai-ledger\.jsonl/);
  assert.match(ledgers, /packages\/remember/);
  assert.match(ledgers, /not permission to merge or rewrite either file/);
  assert.equal(ledgers.includes('`kai_ledger.json`') && ledgers.includes('`kai-ledger.jsonl`'), true);
});
