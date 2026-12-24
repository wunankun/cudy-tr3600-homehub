#!/usr/bin/env node
'use strict';

/*
 * 生成每个页面的静态预览 HTML。
 *
 * 用法：
 *   node tools/preview.cjs
 *   node tools/preview.cjs tests/fixtures/status.sample.json preview/homehub-
 *
 * 预览会内联 LuCI 的 cascade.css，确保复选框遮罩等全局样式与路由器上一致。
 */

const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const STATUS_FILE = process.argv[2] || path.join(ROOT, 'tests/fixtures/status.sample.json');
const OUT_PREFIX = process.argv[3] || path.join(ROOT, 'preview/homehub-');
const VIEW_FILE = path.join(ROOT, 'src/router/www/luci-static/resources/view/cudyhub.js');
const PWA_SOURCE = path.join(ROOT, 'src/router/www/luci-static/resources/homehub');
const LUCI_FILE = path.join(ROOT, 'tests/vendor/luci.js');
const CASCADE_FILE = path.join(ROOT, 'tools/vendor/luci-cascade.css');
const PWA_BASE = 'luci-static/resources/homehub';
const PWA_HEAD = [
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
  '<meta name="theme-color" content="#f5f5f5">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="default">',
  '<meta name="apple-mobile-web-app-title" content="HomeHub">',
  `<link rel="manifest" href="${PWA_BASE}/manifest.json">`,
  `<link rel="apple-touch-icon" sizes="180x180" href="${PWA_BASE}/icon-180.png">`,
  `<link rel="icon" type="image/svg+xml" href="${PWA_BASE}/icon.svg">`
].join('');

const dom = new JSDOM(
  `<!doctype html><html><head>${PWA_HEAD}</head><body data-page="admin-homehub"></body></html>`,
  { url: 'https://192.168.88.1/' }
);
global.document = dom.window.document;
global.window = dom.window;
global.navigator = dom.window.navigator;

const luciSource = fs.readFileSync(LUCI_FILE, 'utf8');
const methods = luciSource.split('const DOM=Class.singleton({')[1].split(',registry:{}')[0];
const lib = new Function('return ({' + methods + '})')();
const E = lib.create.bind(lib);
const data = JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8'));
const cascade = fs.existsSync(CASCADE_FILE) ? fs.readFileSync(CASCADE_FILE, 'utf8') : '';

const view = new Function(
  'E', 'L', 'view', 'rpc', 'ui', 'setInterval',
  fs.readFileSync(VIEW_FILE, 'utf8')
)(
  E,
  {
    url: (...parts) => parts.join('/'),
    resource: (...parts) => '/luci-static/resources/' + parts.join('/')
  },
  { extend: x => x },
  { declare: spec => async () => spec.method === 'scan' ? { items: [] } : data },
  {},
  () => 0
);

const root = view.render(data);
document.body.append(root);

const syncFormState = () => {
  root.querySelectorAll('input').forEach(input => {
    if (input.type === 'checkbox') {
      if (input.checked) input.setAttribute('checked', '');
      else input.removeAttribute('checked');
    } else if (input.value !== '') {
      input.setAttribute('value', input.value);
    }
    if (input.disabled) input.setAttribute('disabled', '');
  });
  root.querySelectorAll('select').forEach(select => {
    [...select.options].forEach((option, index) => {
      if (index === select.selectedIndex) option.setAttribute('selected', '');
      else option.removeAttribute('selected');
    });
    if (select.disabled) select.setAttribute('disabled', '');
  });
  root.querySelectorAll('textarea').forEach(textarea => {
    textarea.textContent = textarea.value;
  });
};

fs.mkdirSync(path.dirname(OUT_PREFIX), { recursive: true });
const previewAssets = path.join(path.dirname(OUT_PREFIX), PWA_BASE);
fs.rmSync(previewAssets, { recursive: true, force: true });
fs.mkdirSync(path.dirname(previewAssets), { recursive: true });
fs.cpSync(PWA_SOURCE, previewAssets, { recursive: true });

const names = ['home', 'network', 'proxy', 'rules', 'filter', 'devices', 'remote', 'usb'];
const nav = [...root.querySelectorAll('.ch-nav button')];

if (nav.length !== names.length) {
  throw new Error(`Navigation count mismatch: expected ${names.length}, got ${nav.length}`);
}

nav.forEach((tab, index) => {
  tab.click();
  syncFormState();
  const html = '<!doctype html><html><head><meta charset="utf-8">' +
    PWA_HEAD +
    `<style>${cascade}</style><style>html,body{margin:0}</style></head>` +
    `<body data-page="admin-homehub">${root.outerHTML}</body></html>`;
  fs.writeFileSync(OUT_PREFIX + names[index] + '.html', html);
});

console.log(`Preview written to ${OUT_PREFIX}{${names.join(',')}}.html`);
