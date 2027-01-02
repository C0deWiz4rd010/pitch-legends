// Counts controls that do not carry a part of the kit yet, page by page, and the style rules with which
// pages still dress controls themselves. Both numbers may only shrink: more than the baseline fails as new
// debt, less fails until `--update` locks the gain in, so nobody can quietly spend it again.
//
// A third number counts where a page paints over a part of the kit: rules for a class that stands on such a control.
//
//   node tools/check-kit.mjs            check against the baseline
//   node tools/check-kit.mjs --update   write lower numbers as the new baseline (refuses higher ones)
//   node tools/check-kit.mjs --list features/office   show what is still plain
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parseTemplate } from '@angular/compiler';
import postcss from 'postcss';
import scss from 'postcss-safe-parser';
import ts from 'typescript';

const value = (flag) => { const at = process.argv.indexOf(flag); return at < 0 ? undefined : process.argv[at + 1]; };
const root = resolve(value('--root') ?? 'src/app'), baselinePath = resolve(value('--baseline') ?? 'tools/kit-baseline.json');

/** Which parts may sit on which native element. A part on the wrong element counts as no part. */
const PARTS = {
  button: ['appBand', 'appTape', 'appChalk', 'appPocket', 'appPlate', 'appPick', 'appSnip', 'appSwitch', 'appPeg', 'appThing'],
  link: ['appBand', 'appTape', 'appChalk', 'appPlate', 'appPeg', 'appThing'],
  select: ['appList'], range: ['appSlide'], checkbox: ['appTick', 'appSwitch'], radio: ['appPick'],
  number: ['appNumber'], text: ['appStrip'], textarea: ['appStrip'], colour: ['appPatch'], summary: ['appFold'], dialog: ['appSheet'],
};
/** Comes with `KIT_FORMS`; everything else with `KIT`. */
const FORMS = ['appList', 'appSlide', 'appTick', 'appSwitch', 'appNumber', 'appStrip', 'appPatch'];
/** Parts that are only half drawn without what goes around them. */
const AROUND = { appSlide: ['app-slide'], appNumber: ['app-number'], appList: ['.kit-list'] };
/** Plain on purpose. Every entry needs a reason. */
const EXEMPT = [
  { file: /touch-controls\.component/, kind: 'button', why: 'thumb pads of the match, dressed by the HUD step with their own geometry' },
  { file: /./, kind: 'file', why: 'hidden file inputs, opened by a kit button next to them' },
  { file: /(league\.page|talent-tree\.component)/, kind: 'clickable:g', why: 'points inside a drawing, role button and keys are their own' },
];

const walk = (directory) => readdirSync(directory).flatMap((name) => { const path = join(directory, name); return statSync(path).isDirectory() ? walk(path) : [path]; });
const text = (node) => (node && ts.isStringLiteralLike(node) ? node.text : undefined);

function componentsOf(path) {
  const source = readFileSync(path, 'utf8');
  if (!source.includes('@Component(')) return [];
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true), found = [];
  file.forEachChild((node) => {
    for (const decorator of ts.isClassDeclaration(node) ? ts.getDecorators(node) ?? [] : []) {
      if (!ts.isCallExpression(decorator.expression) || decorator.expression.expression.getText() !== 'Component') continue;
      const meta = decorator.expression.arguments[0], read = (key) => meta.properties.find((entry) => entry.name?.getText() === key)?.initializer;
      const url = text(read('templateUrl')), styles = read('styles'), sheets = read('styleUrl') ?? read('styleUrls');
      const list = (node) => (node ? (ts.isArrayLiteralExpression(node) ? [...node.elements] : [node]).map(text).filter((entry) => entry !== undefined) : []);
      found.push({
        template: url ? readFileSync(join(dirname(path), url), 'utf8') : text(read('template')) ?? '',
        line: url ? 0 : file.getLineAndCharacterOfPosition(read('template')?.getStart() ?? 0).line,
        imports: (read('imports')?.getText() ?? '').match(/\w+/g) ?? [],
        css: [...list(styles), ...list(sheets).map((sheet) => readFileSync(join(dirname(path), sheet), 'utf8'))].join('\n'),
      });
    }
  });
  return found;
}

function kindOf(node, names, attributes) {
  if (node.name === 'button' || node.name === 'select' || node.name === 'textarea' || node.name === 'summary' || node.name === 'dialog') return node.name;
  if (node.name === 'a' && names.some((name) => name === 'routerLink' || name === 'href' || name === 'attr.href')) return 'link';
  if (node.name === 'input') return { range: 'range', checkbox: 'checkbox', radio: 'radio', number: 'number', color: 'colour', file: 'file' }[attributes.type] ?? 'text';
  // A click on something that is no control is a control nobody can reach with keys or a controller.
  // Somebody who writes the role of a button onto something else owes the keys as well.
  const pressed = attributes.role === 'button' || (!node.name.startsWith('app-') && (node.outputs ?? []).some((output) => output.name === 'click'));
  return pressed ? `clickable:${node.name.replace(/^:svg:/, '')}` : undefined;
}

const plain = {}, rules = {}, over = {}, missing = [], listed = [], bold = [];
for (const path of walk(root).filter((name) => name.endsWith('.ts') && !name.endsWith('.spec.ts'))) {
  const file = relative(root, path).replaceAll('\\', '/');
  for (const component of componentsOf(path)) {
    const worn = new Set();
    const visit = (nodes, parents = []) => {
      for (const node of nodes ?? []) {
        if (node.name && node.attributes && node.inputs) {
          const attributes = Object.fromEntries(node.attributes.map((entry) => [entry.name, entry.value]));
          const names = [...Object.keys(attributes), ...node.inputs.map((input) => (input.type === 1 ? `attr.${input.name}` : input.name))];
          const kind = kindOf(node, names, attributes);
          if (kind) {
            const part = (PARTS[kind] ?? []).find((name) => names.includes(name)), line = component.line + node.startSourceSpan.start.line + 1;
            if (part) for (const name of [...(attributes.class ?? '').split(/\s+/), ...node.inputs.filter((input) => input.type === 2).map((input) => input.name)]) if (name) worn.add(name);
            // Angular says nothing when a directive is written but not imported: the attribute is just dead.
            if (part && !component.imports.includes(FORMS.includes(part) ? 'KIT_FORMS' : 'KIT') && !component.imports.includes(part === 'appSheet' ? 'KitDialog' : part.replace('app', 'Kit'))) missing.push(`${file}:${line} ${part} is not imported`);
            if (AROUND[part] && !AROUND[part].some((around) => parents.includes(around))) missing.push(`${file}:${line} ${part} needs ${AROUND[part][0]} around it`);
            if (!part && !EXEMPT.some((entry) => entry.kind === kind && entry.file.test(file))) { plain[file] = (plain[file] ?? 0) + 1; listed.push(`${file}:${line} ${kind} ${attributes.class ?? ''}`.trimEnd()); }
          }
        }
        const inside = node.name ? [...parents, node.name, ...(node.attributes?.find?.((entry) => entry.name === 'class')?.value ?? '').split(/\s+/).map((name) => `.${name}`)] : parents;
        visit(node.children, inside); visit(node.branches, inside); visit(node.cases, inside); visit(node.groups, inside);
        for (const key of ['empty', 'placeholder', 'loading', 'error']) visit(node[key]?.children, inside);
      }
    };
    visit(parseTemplate(component.template, path).nodes);
    // The bold letters of the reading face run together below 15 px.
    for (const match of component.css.matchAll(/font:[^;{}]*?\b([6-9]00|bold)\s+(\d+(?:\.\d+)?)px[^;{}]*--font-read/g)) if (+match[2] < 15) bold.push(`${file}: ${match[0]}`);
    if (file.startsWith('shared/kit/')) continue;
    // Position and size of a control belong to the page, its dress does not.
    postcss().process(component.css, { parser: scss, from: undefined }).root.walkDecls(/^(background|border|box-shadow|color|font|text-transform|letter-spacing|outline|appearance)/, (declaration) => {
      const last = (declaration.parent.selector ?? '').split(',').some((selector) => /(^|[\s>+~&])(button|select|input|summary|textarea)(?![\w-])[^\s>+~]*$|\.btn[^\s>+~]*$/.test(selector.trim()));
      if (last) rules[file] = (rules[file] ?? 0) + 1;
      else if ((declaration.parent.selector ?? '').split(',').some((selector) => (/[^\s>+~]*$/.exec(selector.trim())?.[0].match(/\.[\w-]+/g) ?? []).some((name) => worn.has(name.slice(1))))) over[file] = (over[file] ?? 0) + 1;
    });
  }
}

const sum = (map) => Object.values(map).reduce((total, count) => total + count, 0);
const sorted = (map) => Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)));
const only = value('--list');
if (only !== undefined) { console.log(listed.filter((entry) => entry.startsWith(only)).join('\n')); process.exit(0); }
const now = { controls: { total: sum(plain), files: sorted(plain) }, dress: { total: sum(rules), files: sorted(rules) }, over: { total: sum(over), files: sorted(over) } };
const before = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')) : undefined;
const compare = (want) => ['controls', 'dress', 'over'].flatMap((part) => [...new Set([...Object.keys(now[part].files), ...Object.keys(before?.[part]?.files ?? {})])]
  .map((file) => ({ part, file, was: before?.[part]?.files[file] ?? 0, is: now[part].files[file] ?? 0 })).filter(({ was, is }) => (want === 'more' ? is > was : is < was)));
const show = (rows) => rows.map(({ part, file, was, is }) => `  ${{ dress: 'own dress of controls', over: 'paint over a kit part', controls: 'plain controls' }[part]} ${file}: ${was} -> ${is}`).join('\n');
const more = before ? compare('more') : [], less = before ? compare('less') : [];
if (missing.length) { console.error(`Kit parts that do nothing:\n  ${missing.join('\n  ')}`); process.exit(1); }
if (bold.length) { console.error(`Bold reading face below 15 px, take the regular one:\n  ${bold.join('\n  ')}`); process.exit(1); }
if (more.length) { console.error(`New controls without a kit part (see --list <file>):\n${show(more)}`); process.exit(1); }
if (process.argv.includes('--update') || !before) {
  if (!process.argv.includes('--update')) { console.error('No baseline yet; run with --update first.'); process.exit(1); }
  writeFileSync(baselinePath, JSON.stringify(now, null, 2) + '\n');
  console.log(`Baseline written: ${now.controls.total} plain controls in ${Object.keys(plain).length} files, ${now.dress.total} own declarations on controls, ${now.over.total} over kit parts.`);
  process.exit(0);
}
if (less.length) { console.error(`Fewer than the baseline, well done. Lock it in with --update:\n${show(less)}`); process.exit(1); }
console.log(`Kit check passed: ${now.controls.total} plain controls and ${now.dress.total} own declarations left, ${now.over.total} over kit parts.`);
