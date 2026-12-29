'use strict';

/*
 * HomeHub 面板离线回归测试。
 *
 * 不连接路由器，使用 tests/fixtures/status.sample.json 的合成状态。
 * 运行：npm test
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const VIEW_FILE = path.join(ROOT, 'src/router/www/luci-static/resources/view/cudyhub.js');
const HOMEHUB_DIR = path.join(ROOT, 'src/router/www/luci-static/resources/homehub');
const MANIFEST_FILE = path.join(HOMEHUB_DIR, 'manifest.json');
const MANAGER_FILE = path.join(ROOT, 'src/router/etc/homehub/manager.lua');
const MAINTENANCE_FILE = path.join(ROOT, 'src/router/etc/homehub/maintenance');
const FAN_FILE = path.join(ROOT, 'src/router/etc/homehub/fan');
const TRAFFIC_FILE = path.join(ROOT, 'src/router/etc/homehub/traffic');
const TAILSCALE_FILE = path.join(ROOT, 'src/router/etc/homehub/tailscale-ctl');
const RPCD_FILE = path.join(ROOT, 'src/router/usr/libexec/rpcd/cudyhub');
const INIT_FILE = path.join(ROOT, 'src/router/etc/init.d/homehub');
const DEPLOY_FILE = path.join(ROOT, 'scripts/panel-deploy.sh');
const BACKUP_FILE = path.join(ROOT, 'scripts/panel-backup.sh');
const LUCI_FILE = path.join(ROOT, 'tests/vendor/luci.js');
const FIXTURE_FILE = path.join(__dirname, 'fixtures/status.sample.json');
const DEFAULT_BASE_FILE = path.join(ROOT, 'src/router/etc/homehub/base.default.json');
const EXAMPLE_BASE_FILE = path.join(ROOT, 'config/base.example.json');
const EXAMPLE_PREFS_FILE = path.join(ROOT, 'config/prefs.example.json');

const dom = new JSDOM('<body data-page="admin-homehub"></body>', { url: 'https://192.168.50.1/' });
global.document = dom.window.document;
global.window = dom.window;
global.navigator = dom.window.navigator;

const luciSource = fs.readFileSync(LUCI_FILE, 'utf8');
const methods = luciSource.split('const DOM=Class.singleton({')[1].split(',registry:{}')[0];
const lib = new Function('return ({' + methods + '})')();
const E = lib.create.bind(lib);

const fixture = JSON.parse(fs.readFileSync(FIXTURE_FILE, 'utf8'));
fixture.clients = [
  {
    mac: '3a:f3:f7:ea:ac:18', name: 'Mac', ip: '192.168.50.156', band: '5G',
    tx: 1024, rx: 2048, proxyTx: 512, proxyRx: 256,
    fixed: true, fixedIp: '192.168.50.156', fixedManaged: true
  },
  {
    mac: '26:0e:cf:e4:4d:f7', name: 'iPhone', ip: '192.168.50.207', band: '2.4G',
    tx: 1024, rx: 2048, proxyTx: 1024, proxyRx: 2048,
    fixed: false, fixedIp: '', fixedManaged: false
  }
];
fixture.direct = '';
fixture.adsBypass = [];

const defaultBase = JSON.parse(fs.readFileSync(DEFAULT_BASE_FILE, 'utf8'));
assert.deepStrictEqual(
  defaultBase,
  JSON.parse(fs.readFileSync(EXAMPLE_BASE_FILE, 'utf8')),
  'base.default.json should stay in sync with config/base.example.json'
);
assert.equal(defaultBase['proxy-providers'].provider.path, './nodes.yaml');
assert(defaultBase['proxy-providers'].provider.url.includes('provider.example'));
assert(fs.readFileSync(path.join(ROOT, 'scripts/panel-files.sh'), 'utf8').includes('etc/homehub/base.default.json'));
assert(fs.readFileSync(path.join(ROOT, 'scripts/panel-files.sh'), 'utf8').includes('etc/homehub/traffic'));
const examplePrefs = JSON.parse(fs.readFileSync(EXAMPLE_PREFS_FILE, 'utf8'));
assert(Array.isArray(examplePrefs.rules), 'example prefs should store custom rules under the backend rules field');
assert(!Object.prototype.hasOwnProperty.call(examplePrefs, 'customRules'),
  'example prefs must not use the status-only customRules key');

const calls = [];
const rpc = {
  declare: spec => async (...args) => {
    calls.push([spec.method, ...args]);
    if (spec.method === 'scan') {
      return { items: [{ ssid: 'test', enc: 'psk2', band: 2, signal: -49, channel: 1 }] };
    }
    return fixture;
  }
};

const viewSource = fs.readFileSync(VIEW_FILE, 'utf8');
assert(!viewSource.includes('.replaceChildren('), 'panel must not rely on Element.replaceChildren for older Safari');
delete dom.window.Element.prototype.replaceChildren;
const view = new Function(
  'E', 'L', 'view', 'rpc', 'ui', 'setInterval',
  viewSource
)(
  E,
  { url: (...parts) => parts.join('/') },
  { extend: x => x },
  rpc,
  {},
  () => 0
);

const root = view.render(fixture);
document.body.append(root);

(async () => {
  const style = root.querySelector('style').textContent;
  assert(style.includes('width:40px;height:22px'), 'switch size should remain 40x22');
  assert(style.includes('width:16px;height:16px'), 'switch knob should be a 16px circle');
  assert(style.includes('background:#2f8f5e'), 'enabled switch should use the green track');
  assert(style.includes('-webkit-mask:none!important;mask:none!important'), 'LuCI checkmark mask must stay disabled');
  assert(style.includes('.ch-device-toggles .ch-check{flex:none;flex-direction:row;gap:8px'), 'device icon should follow its switch');
  assert(root.classList.contains('ch-no-flex-gap'), 'legacy flex gap fallback should activate when flex gap is unavailable');
  assert(style.includes('#ch.ch-no-flex-gap .ch-main>*+*{margin-top:16px}'), 'main sections need legacy spacing');
  assert(style.includes('#ch.ch-no-flex-gap .ch-field>*+*{margin-top:6px}'), 'form fields need legacy spacing');
  assert(style.includes('#ch .ch-day-grid{'), 'schedule should provide weekday buttons');
  assert(style.includes('#ch button.ch-day-btn{position:relative;') && style.includes('opacity:.5}'),
    'unselected weekday buttons should be visibly dimmed');
  assert(style.includes('#ch button.ch-day-btn.on{background:var(--ch-surface);color:var(--ch-text-2);'),
    'selected weekday buttons should keep the neutral surface style');
  assert(style.includes('#ch button.ch-day-btn.on:after{'), 'selected weekday buttons should show a small check mark');
  const managerSource = fs.readFileSync(MANAGER_FILE, 'utf8');
  assert(managerSource.includes('schedule_parts') && managerSource.includes('schedule_string'));
  assert(managerSource.includes("..' /sbin/reboot # homehub-reboot'"), 'schedule cron should include weekday field');
  assert(managerSource.includes("ok('/etc/init.d/cron enable')"), 'schedule should ensure cron starts at boot');
  assert(managerSource.includes("arg[1]=='bootretry'"), 'saved relay should be retried after boot failures');
  assert(managerSource.includes('local delays={20,45}'), 'boot relay retry delays should stay bounded');
  assert(managerSource.includes("os.remove(tmp..'boot-retry')"), 'manual network changes should cancel pending boot retries');
  const tailscaleSource = fs.readFileSync(TAILSCALE_FILE, 'utf8');
  assert(tailscaleSource.includes('/etc/init.d/tailscale enable'),
    'enabling Tailscale should also persist boot startup for other users');
  assert(tailscaleSource.includes('/etc/init.d/tailscale disable'),
    'disabling Tailscale should persist across reboot');

  const nav = [...root.querySelectorAll('.ch-nav button')];
  assert.equal(nav.length, 8);
  assert.deepEqual(
    nav.map(button => button.querySelector('span:not(.ch-badge)').textContent),
    ['首页', '联网', '代理', '规则', '过滤', '设备', '远程', '存储']
  );
  assert.deepEqual(
    [...root.querySelectorAll('.ch-side-links a')].map(link => link.textContent.trim()),
    ['OpenWrt 管理', '退出']
  );
  assert.equal(root.querySelectorAll('.ch-side .ch-metric').length, 0);
  assert.equal(root.querySelector('.ch-brand').textContent.includes('Lab Router v2'), true);
  const hero = root.querySelector('.ch-hero');
  assert(hero && !hero.hidden);

  for (const tab of nav) {
    tab.click();
    const content = root.querySelector('.ch-content');
    const isHome = tab.textContent.includes('首页');
    assert.equal(hero.hidden, !isHome, 'hero should only appear on home');
    assert(content.querySelector('h3'));
    assert(!content.textContent.includes('undefined'), `${tab.textContent} contains undefined`);
    assert(!content.textContent.includes('[object Object]'), `${tab.textContent} contains [object Object]`);
    assert(![...content.querySelectorAll('button')].some(button =>
      ['管理中继', '恢复配置', '无线设置', '绑定 IP'].includes(button.textContent.trim())
    ), `${tab.textContent} should not keep cross-page jump buttons`);
    if (!tab.textContent.includes('远程')) {
      assert.equal(content.querySelectorAll('a[href]').length, 0, `${tab.textContent} should not contain page-jump links`);
    }

    if (isHome) {
      assert(content.textContent.includes('一键体检与自动修复'));
      assert(content.textContent.includes('系统资源'));
      assert(content.textContent.includes('定时重启'));
      assert(content.textContent.includes('42%'));
      assert(!content.textContent.includes('上网与代理'));
      assert(!content.textContent.includes('常用工具'));
      assert(!content.textContent.includes('服务固定节点'));
      const scheduleCard = [...content.querySelectorAll('.ch-card')].find(card => card.querySelector('h3').textContent === '定时重启');
      assert(scheduleCard);
      const dayButtons = [...scheduleCard.querySelectorAll('.ch-day-btn')];
      assert.deepEqual(dayButtons.map(button => button.textContent), ['周一', '周二', '周三', '周四', '周五', '周六', '周日']);
      assert.deepEqual(
        dayButtons.filter(button => button.getAttribute('aria-pressed') === 'true').map(button => button.dataset.day),
        ['1', '3', '5']
      );
      assert.equal(scheduleCard.querySelector('input[type=time]').value, '04:00');
      assert(scheduleCard.querySelector('.ch-toggle-row input[type=checkbox]').checked);
      assert(!content.textContent.includes('当前使用临时中继'));
    }

    if (tab.textContent.includes('联网')) {
      assert(content.textContent.includes('联网方式与优先级'));
      assert(content.textContent.includes('USB 联网'));
      assert(content.textContent.includes('配对 iPhone'));
      assert(!content.textContent.includes('ch-section-title'),
        'section heading classes must not render as visible text');
      assert(content.querySelector('h4.ch-section-title'));
      assert.equal(content.querySelectorAll('.ch-field select').length, 1);
      [...content.querySelectorAll('button')].find(button => button.textContent.includes('扫描')).click();
      await new Promise(resolve => setTimeout(resolve, 50));
      assert(content.textContent.includes('test'));
    }

    if (tab.textContent.includes('代理')) {
      assert(content.querySelectorAll('.ch-node').length > 1);
      const autoCards = [...content.querySelectorAll('.ch-auto-grid > .ch-auto-card')];
      assert.equal(autoCards.length, 2);
      const activeNodeButtons = [...content.querySelectorAll('.ch-node.on')];
      assert.equal(activeNodeButtons.length, 1, 'auto mode should highlight the actual node in use');
      assert(activeNodeButtons[0].textContent.includes(fixture.auto));
      assert(activeNodeButtons[0].textContent.includes('正在使用'));
      const stableRows = [...content.querySelectorAll('.ch-stable-row')];
      assert.equal(stableRows.length, 4);
      assert.deepEqual(stableRows.map(row => row.dataset.stable), ['openai', 'claude', 'google', 'gemini']);
      assert(!content.textContent.includes('服务固定节点开关'));
      assert(!content.textContent.includes('专属固定出口'));
      assert(!content.textContent.includes('Proxiware'));
      assert(!content.textContent.includes('当前没有服务使用它'));
      assert(!content.textContent.includes('已接入，尚未测速'));
      assert(!content.textContent.includes('US-Static-ISP'));
      assert(!content.textContent.includes('专用 SOCKS5'));

      for (const [key, label] of [['openai', 'OpenAI / Codex'], ['claude', 'Claude'], ['google', 'Google'], ['gemini', 'Gemini']]) {
        const row = content.querySelector(`.ch-stable-row[data-stable="${key}"]`);
        assert(row && row.textContent.includes(label));
        const check = row.querySelector('label.ch-check');
        assert(check, 'stable switch should use a real label.ch-check');
        assert(!row.querySelector('div.label'));
        assert(!row.textContent.includes('ch-check'));
        assert.equal(check.querySelector('input[type="checkbox"]').getAttribute('aria-label'), label + ' 固定节点开关');
        assert.equal(row.querySelector('select').getAttribute('aria-label'), label + ' 固定节点');
      }

      const countrySelect = autoCards[1].querySelector('select');
      countrySelect.value = '日本';
      countrySelect.dispatchEvent(new window.Event('change', { bubbles: true }));
      assert(content.querySelectorAll('.ch-node').length > 0);
      assert([...content.querySelectorAll('.ch-node')].every(node => node.textContent.includes('日本')));
      countrySelect.value = '';
      countrySelect.dispatchEvent(new window.Event('change', { bubbles: true }));
      assert(content.querySelectorAll('.ch-node').length > 1);

      const node = [...content.querySelectorAll('.ch-node')].find(button => !button.classList.contains('on'));
      node.click();
      assert(node.classList.contains('on'), 'node selection should update immediately');
      assert(node.classList.contains('ch-loading'), 'clicked node should show loading state');
      assert(root.querySelector('.ch-progress').classList.contains('on'));
      await new Promise(resolve => setTimeout(resolve, 850));
      assert(!root.querySelector('.ch-progress').classList.contains('on'));
      assert(root.querySelector('.ch-toast').textContent.includes('节点已切换'));

      const beforeStableCalls = calls.length;
      const claudeRow = content.querySelector('.ch-stable-row[data-stable="claude"]');
      const otherRows = [...content.querySelectorAll('.ch-stable-row')]
        .filter(row => row !== claudeRow)
        .map(row => ({
          key: row.dataset.stable,
          checked: row.querySelector('input[type="checkbox"]').checked,
          value: row.querySelector('select').value
        }));
      const claudeBox = claudeRow.querySelector('input[type="checkbox"]');
      const claudeSelect = claudeRow.querySelector('select');
      const nextEnabled = !claudeBox.checked;
      claudeBox.checked = nextEnabled;
      claudeBox.dispatchEvent(new window.Event('change', { bubbles: true }));
      assert.equal(claudeRow.classList.contains('on'), nextEnabled);
      assert.equal(claudeRow.querySelector('label.ch-check').children.length, 1);
      assert(!claudeRow.textContent.includes('已开启') && !claudeRow.textContent.includes('已关闭'));
      assert(root.querySelector('.ch-progress').classList.contains('on'));
      assert(root.querySelector('.ch-toast').textContent.includes('正在更新服务固定节点开关'));

      const stableCalls = calls.slice(beforeStableCalls).filter(call => call[0] === 'change' && call[1] === 'stable');
      assert.equal(stableCalls.length, 1);
      assert.equal(stableCalls[0][2], 'claude');
      const stablePayload = JSON.parse(stableCalls[0][3]);
      assert.equal(stablePayload.enabled, nextEnabled);
      assert.equal(stablePayload.node, claudeSelect.value);
      for (const previous of otherRows) {
        const row = content.querySelector(`.ch-stable-row[data-stable="${previous.key}"]`);
        assert.equal(row.querySelector('input[type="checkbox"]').checked, previous.checked);
        assert.equal(row.querySelector('select').value, previous.value);
      }
      await new Promise(resolve => setTimeout(resolve, 3650));
      assert(!root.querySelector('.ch-progress').classList.contains('on'));
      assert(root.querySelector('.ch-toast').textContent.includes('Claude'));
    }

    if (tab.textContent.includes('规则')) {
      assert(content.querySelector('.ch-rule-form'));
      assert(content.querySelector('.ch-custom-list'));
      assert(content.textContent.includes('白名单 · 优先直连'));
      assert(content.textContent.includes('黑名单 · 总是拦截'));
      assert(content.textContent.includes('查看匹配顺序'));
      assert(content.querySelector('details.ch-details'));
      assert.equal(content.querySelector('details.ch-details').open, false);
      const lists = [...content.querySelectorAll('.ch-form-grid textarea')];
      assert.equal(lists.length, 2);
      assert.equal(lists[0].value, 'example.com');
      lists[0].value = 'direct.example';
      lists[0].dispatchEvent(new window.Event('input', { bubbles: true }));
      lists[1].value = 'ads.example';
      lists[1].dispatchEvent(new window.Event('input', { bubbles: true }));
      assert(content.textContent.includes('有未保存修改'));
      const beforeRuleSave = calls.length;
      [...content.querySelectorAll('button')].find(button => button.textContent === '保存域名名单').click();
      await new Promise(resolve => setTimeout(resolve, 40));
      const ruleCall = calls.slice(beforeRuleSave).find(call => call[0] === 'change' && call[1] === 'policy');
      assert(ruleCall);
      const rulePayload = JSON.parse(ruleCall[3]);
      assert.equal(rulePayload.white, 'direct.example');
      assert.equal(rulePayload.black, 'ads.example');
      await new Promise(resolve => setTimeout(resolve, 4600));
    }

    if (tab.textContent.includes('过滤')) {
      assert(content.textContent.includes('广告过滤'));
      assert(content.textContent.includes('规则库'));
      assert(!content.textContent.includes('按设备跳过广告过滤'));
      assert.equal(content.querySelectorAll('textarea').length, 0, 'filter page should not own domain lists');
      assert(content.textContent.includes('暂停 10 分钟') || content.textContent.includes('立即恢复'));
      const box = content.querySelector('input[type=checkbox]');
      box.checked = !box.checked;
      box.dispatchEvent(new window.Event('change', { bubbles: true }));
      assert(content.textContent.includes('有未保存修改'));
    }

    if (tab.textContent.includes('设备')) {
      assert(content.querySelector('.ch-device-toggles'));
      assert(content.textContent.includes('已固定 IP'));
      assert(content.textContent.includes('固定 IP'));
      assert(![...content.querySelectorAll('button,a.ch-btn')].some(node => node.textContent.includes('绑定 IP')),
        'redundant bind-IP entry should stay removed');
      assert.equal(content.querySelectorAll('.ch-fix-editor').length, 0,
        'fixed-IP editor should stay collapsed until requested');
      assert.equal(content.querySelectorAll('.ch-fix-edit input.ch-ip-tail').length, 0,
        'device rows should not keep always-visible IP inputs');

      const rows = [...content.querySelectorAll('.ch-device')];
      const macRow = rows.find(row => row.textContent.includes('Mac'));
      const phoneRow = rows.find(row => row.textContent.includes('iPhone') && !row.textContent.includes('KKK'));
      const trafficBoxes = [...macRow.querySelectorAll('.ch-traffic-box')];
      assert.equal(trafficBoxes.length, 2, 'device traffic should use separate direct and proxy boxes');
      assert(trafficBoxes[0].textContent.includes('直连'));
      assert(trafficBoxes[0].textContent.includes('↓ 512 B'));
      assert(trafficBoxes[0].textContent.includes('↑ 2 KB'));
      assert.equal(trafficBoxes[0].querySelectorAll('.ch-traffic-line').length, 2);
      assert(trafficBoxes[0].querySelector('.ch-traffic-down') && trafficBoxes[0].querySelector('.ch-traffic-up'));
      const firstTrafficLines = [...trafficBoxes[0].querySelectorAll('.ch-traffic-line')];
      assert(firstTrafficLines[0].textContent.startsWith('↑') && firstTrafficLines[1].textContent.startsWith('↓'));
      assert(trafficBoxes[1].textContent.includes('代理'));
      assert(trafficBoxes[1].textContent.includes('↓ 512 B'));
      assert(trafficBoxes[1].textContent.includes('↑ 256 B'));
      assert.equal(trafficBoxes[1].querySelectorAll('.ch-traffic-line').length, 2);
      assert(!macRow.textContent.includes('普通'));
      const deviceInfo = macRow.querySelector('.ch-device-info');
      assert(deviceInfo && deviceInfo.querySelector(':scope > .ch-device-name') &&
        deviceInfo.querySelector(':scope > .ch-device-meta') &&
        trafficBoxes[0].closest('.ch-traffic-grid').parentElement === macRow,
        'device name and IP should keep the original two-line layout and traffic should follow the whole info block');
      const macTrigger = macRow.querySelector('.ch-fix-trigger');
      const phoneTrigger = phoneRow.querySelector('.ch-fix-trigger');
      assert(macTrigger && macTrigger.textContent.includes('已固定 IP') && macTrigger.textContent.includes('编辑'));
      assert(phoneTrigger && phoneTrigger.textContent.includes('固定 IP'));
      assert.equal(macTrigger.getAttribute('aria-expanded'), 'false');

      macTrigger.click();
      const macEditor = macRow.querySelector('.ch-fix-editor');
      assert(macEditor);
      assert.equal(macTrigger.getAttribute('aria-expanded'), 'true');
      const macTail = macEditor.querySelector('input.ch-ip-tail');
      assert(macTail);
      assert.equal(macTail.value, '156');
      assert.equal(macEditor.querySelector('.ch-ip-prefix').textContent, '192.168.50.');
      assert.equal(macTail.placeholder, '100-249');
      assert.equal(macTail.getAttribute('aria-label'), 'Mac 固定 IP 末三位');
      assert.deepEqual([...macEditor.querySelectorAll('button')].map(button => button.textContent), ['保存', '取消', '解除固定']);

      phoneTrigger.click();
      assert(!macRow.querySelector('.ch-fix-editor'), 'opening another editor should collapse the previous one');
      const phoneEditor = phoneRow.querySelector('.ch-fix-editor');
      assert(phoneEditor);
      const phoneTail = phoneEditor.querySelector('input.ch-ip-tail');
      assert.equal(phoneTail.value, '207');
      assert.deepEqual([...phoneEditor.querySelectorAll('button')].map(button => button.textContent), ['保存', '取消']);
      phoneTail.value = '2a50';
      phoneTail.dispatchEvent(new window.Event('input', { bubbles: true }));
      assert.equal(phoneTail.value, '250', 'IP tail input should keep digits only');

      const beforeFixCalls = calls.length;
      phoneTail.value = '250';
      [...phoneEditor.querySelectorAll('button')].find(button => button.textContent === '保存').click();
      await new Promise(resolve => setTimeout(resolve, 30));
      assert.equal(
        calls.slice(beforeFixCalls).filter(call => call[0] === 'change' && call[1] === 'fixip').length,
        0,
        'out-of-range last octet should be rejected before RPC'
      );

      phoneTail.value = '208';
      [...phoneEditor.querySelectorAll('button')].find(button => button.textContent === '保存').click();
      await new Promise(resolve => setTimeout(resolve, 30));
      const fixCall = calls.slice(beforeFixCalls).find(call => call[0] === 'change' && call[1] === 'fixip');
      assert(fixCall);
      assert.equal(JSON.parse(fixCall[3]).ip, '192.168.50.208');
      await new Promise(resolve => setTimeout(resolve, 1050));

      const freshMac = [...content.querySelectorAll('.ch-device')].find(row => row.textContent.includes('Mac'));
      const switches = [...freshMac.querySelectorAll('.ch-device-toggles input[type=checkbox]')];
      assert.equal(switches.length, 2);
      assert.equal(freshMac.querySelectorAll('.ch-toggle-ico svg').length, 2);
      const iconSvgs = freshMac.querySelectorAll('.ch-toggle-ico svg');
      assert.equal(iconSvgs[0].querySelectorAll('path').length, 4, 'rocket icon should keep its four strokes');
      assert.equal(iconSvgs[1].querySelectorAll('path').length, 5, 'AD icon should include the halo slash and final slash');
      assert(iconSvgs[1].querySelector('path[stroke="#ffffff"]'), 'AD icon should keep its slash halo');
      assert.equal(switches[0].getAttribute('aria-label'), 'Mac 走代理');
      assert.equal(switches[1].getAttribute('aria-label'), 'Mac 广告过滤');
      assert(switches[0].checked && switches[1].checked);

      switches[0].checked = false;
      switches[0].dispatchEvent(new window.Event('change', { bubbles: true }));
      switches[1].checked = false;
      switches[1].dispatchEvent(new window.Event('change', { bubbles: true }));
      assert(content.textContent.includes('有未保存修改'));

      const beforeSave = calls.length;
      [...content.querySelectorAll('button')].find(button => button.textContent.includes('保存设备设置')).click();
      await new Promise(resolve => setTimeout(resolve, 40));
      const saveCall = calls.slice(beforeSave).find(call => call[0] === 'change' && call[1] === 'policy');
      assert(saveCall);
      const payload = JSON.parse(saveCall[3]);
      assert(payload.direct.split(',').includes('192.168.50.156'));
      assert(payload.adsBypass.includes('192.168.50.156'));
    }

    if (tab.textContent.includes('远程')) {
      assert(content.textContent.includes('Tailscale 内网穿透'));
      assert(content.textContent.includes('lab-router'));
      assert(content.textContent.includes('192.168.50.0/24'));
      assert(content.textContent.includes('http://192.168.50.1'));
      assert(!content.textContent.includes('cudy-tr3600'));
      assert(!content.textContent.includes('192.168.88.'));
      assert(!content.textContent.includes('连接状态'));
      const remoteLinks = [...content.querySelectorAll('a[href]')];
      assert.equal(remoteLinks.length, 1);
      assert.equal(remoteLinks[0].href, 'https://login.tailscale.com/admin/machines');
      assert.equal(remoteLinks[0].target, '_blank');
    }

    if (tab.textContent.includes('存储')) {
      assert(content.textContent.includes('USB 存储'));
      assert(content.textContent.includes('允许局域网写入'));
      assert(content.textContent.includes('配置备份'));
      assert(content.textContent.includes('导出配置备份'));
      assert(content.textContent.includes('smb://192.168.50.1/USB'));
      assert(!content.textContent.includes('手机联网'));
      assert(!content.textContent.includes('USB 联网'));
      assert(!content.textContent.includes('管理中继'));
      assert(!content.textContent.includes('恢复配置'));
      assert.equal(content.querySelectorAll('.ch-card.ch-full').length, 0, 'storage should use two focused cards');
    }
  }

  const clone = value => JSON.parse(JSON.stringify(value));
  const navTo = (panelRoot, label) => {
    const tab = [...panelRoot.querySelectorAll('.ch-nav button')].find(button => button.textContent.includes(label));
    assert(tab, `missing navigation tab: ${label}`);
    tab.click();
    return panelRoot.querySelector('.ch-content');
  };

  const findCard = (scope, title) => [...scope.querySelectorAll('.ch-card')].find(card => {
    const heading = card.querySelector('h3');
    return heading && heading.textContent === title;
  });
  const waitTick = (ms = 10) => new Promise(resolve => setTimeout(resolve, ms));
  const waitFor = async (predicate, message, timeout = 700) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      if (predicate()) return;
      await waitTick(5);
    }
    assert.fail(message || 'condition was not met before timeout');
  };
  const makeHarness = (initialData, options = {}) => {
    const recorded = [];
    const intervals = [];
    const realTimers = new Set();
    let longTimers = [];
    let intervalSeq = 0;
    const state = { data: clone(initialData || fixture) };
    const changeHandler = options.change || (() => ({ ok: true }));
    const rpcMock = {
      declare: spec => async (...args) => {
        recorded.push([spec.method, ...args]);
        if (spec.method === 'scan') {
          return { items: [{ ssid: 'test', enc: 'psk2', band: 2, signal: -49, channel: 1 }] };
        }
        if (spec.method === 'status') return clone(state.data);
        if (spec.method === 'change') {
          const result = changeHandler(args[0], args[1], args[2], args);
          if (result && typeof result.then === 'function') return result;
          return clone(result === undefined ? { ok: true } : result);
        }
        return {};
      }
    };
    const scheduledTimeout = (fn, ms = 0, ...args) => {
      if (ms === 600 || ms === 1200) {
        const entry = { __homehubLongTimer: true, fn, args, ms, cancelled: false };
        longTimers.push(entry);
        return entry;
      }
      const handle = setTimeout(() => {
        realTimers.delete(handle);
        fn(...args);
      }, ms);
      realTimers.add(handle);
      return handle;
    };
    const cancelledTimeout = handle => {
      if (handle && handle.__homehubLongTimer) {
        handle.cancelled = true;
        return;
      }
      realTimers.delete(handle);
      clearTimeout(handle);
    };
    const scheduledInterval = (fn, ms = 0) => {
      const id = ++intervalSeq;
      intervals.push({ id, fn, ms, active: true });
      return id;
    };
    const cancelledInterval = id => {
      const entry = intervals.find(item => item.id === id);
      if (entry) entry.active = false;
    };
    const factory = new Function(
      'E', 'L', 'view', 'rpc', 'ui', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout',
      viewSource
    );
    const viewInstance = factory(
      E,
      { url: (...parts) => parts.join('/') },
      { extend: x => x },
      rpcMock,
      {},
      scheduledInterval,
      cancelledInterval,
      scheduledTimeout,
      cancelledTimeout
    );
    const roots = [];
    return {
      state,
      calls: recorded,
      intervals,
      render(override) {
        const rootNode = viewInstance.render(override ? clone(override) : clone(state.data));
        document.body.append(rootNode);
        roots.push(rootNode);
        return rootNode;
      },
      async flushLongTimers() {
        const batch = longTimers.filter(item => !item.cancelled);
        longTimers = longTimers.filter(item => item.cancelled);
        batch.forEach(item => item.fn(...item.args));
        await waitTick(30);
      },
      cleanup() {
        for (const handle of realTimers) clearTimeout(handle);
        realTimers.clear();
        longTimers.forEach(item => { item.cancelled = true; });
        longTimers = [];
        intervals.forEach(item => { item.active = false; });
        roots.forEach(item => { if (item.isConnected) item.remove(); });
        roots.length = 0;
      }
    };
  };
  const changeCalls = (harness, op, value) => harness.calls.filter(call =>
    call[0] === 'change' && call[1] === op && (value === undefined || call[2] === value)
  );
  const withVisibleDocument = async fn => {
    const ownHidden = Object.getOwnPropertyDescriptor(document, 'hidden');
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    try {
      return await fn();
    } finally {
      if (ownHidden) Object.defineProperty(document, 'hidden', ownHidden);
      else delete document.hidden;
    }
  };
  let confirmAnswer = true;
  const confirmMessages = [];
  const originalConfirm = global.confirm;
  global.confirm = message => {
    confirmMessages.push(String(message || ''));
    return typeof confirmAnswer === 'function' ? confirmAnswer(message) : confirmAnswer;
  };

  const legacyScheduleData = clone(fixture);
  legacyScheduleData.schedule = '04:00';
  const legacyScheduleRoot = view.render(legacyScheduleData);
  document.body.append(legacyScheduleRoot);
  const legacyScheduleHome = navTo(legacyScheduleRoot, '首页');
  const legacyScheduleCard = [...legacyScheduleHome.querySelectorAll('.ch-card')]
    .find(card => card.querySelector('h3').textContent === '定时重启');
  const legacyDayButtons = [...legacyScheduleCard.querySelectorAll('.ch-day-btn')];
  assert(legacyDayButtons.every(button => button.getAttribute('aria-pressed') === 'true'), 'legacy daily schedule should select all days');
  assert.equal(legacyScheduleCard.querySelector('input[type=time]').value, '04:00');
  legacyScheduleCard.querySelector('.ch-toggle-row input[type=checkbox]').click();
  assert(legacyDayButtons.every(button => button.disabled), 'weekday buttons should disable with schedule switch');

  const scheduleData = clone(fixture);
  scheduleData.schedule = '1,3,5 04:00';
  const scheduleRoot = view.render(scheduleData);
  document.body.append(scheduleRoot);
  const scheduleHome = navTo(scheduleRoot, '首页');
  const scheduleEditCard = [...scheduleHome.querySelectorAll('.ch-card')]
    .find(card => card.querySelector('h3').textContent === '定时重启');
  const editableDays = [...scheduleEditCard.querySelectorAll('.ch-day-btn')];
  editableDays.find(button => button.dataset.day === '2').click();
  editableDays.find(button => button.dataset.day === '5').click();
  scheduleEditCard.querySelector('input[type=time]').value = '05:30';
  const beforeScheduleSave = calls.length;
  [...scheduleEditCard.querySelectorAll('button')].find(button => button.textContent === '保存计划').click();
  await new Promise(resolve => setTimeout(resolve, 30));
  const scheduleCall = calls.slice(beforeScheduleSave).find(call => call[0] === 'change' && call[1] === 'schedule');
  assert(scheduleCall, 'saving schedule should call the backend');
  assert.deepEqual(JSON.parse(scheduleCall[2]).days, [1, 2, 3]);
  assert.equal(JSON.parse(scheduleCall[2]).time, '05:30');

  const temporaryRelayData = clone(fixture);
  temporaryRelayData.active = '';
  temporaryRelayData.profiles = [];
  const temporaryRelayRoot = view.render(temporaryRelayData);
  document.body.append(temporaryRelayRoot);
  const temporaryRelayHome = navTo(temporaryRelayRoot, '首页');
  assert(temporaryRelayHome.textContent.includes('当前使用临时中继，重启后不会自动重连'));
  const temporaryScheduleCard = [...temporaryRelayHome.querySelectorAll('.ch-card')]
    .find(card => card.querySelector('h3').textContent === '定时重启');
  const beforeTemporarySave = calls.length;
  [...temporaryScheduleCard.querySelectorAll('button')].find(button => button.textContent === '保存计划').click();
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(
    calls.slice(beforeTemporarySave).filter(call => call[0] === 'change' && call[1] === 'schedule').length,
    0,
    'temporary relay should block enabling scheduled reboot'
  );
  assert(temporaryRelayRoot.querySelector('.ch-toast').textContent.includes('请先在联网页保存当前中继'));

  const dynamicData = clone(fixture);
  dynamicData.lan = {
    ip: '10.20.30.1',
    prefix: '10.20.30.',
    subnet: '10.20.30.0/24',
    poolStart: 50,
    poolEnd: 80
  };
  dynamicData.system = { hostname: 'custom-router', model: 'Lab Router v2', release: 'OpenWrt 24.10.0' };
  dynamicData.tailscale.hostname = '';
  dynamicData.tailscale.subnet = '';
  dynamicData.clients = [
    {
      mac: '3a:f3:f7:ea:ac:18', name: 'Desktop', ip: '10.20.30.60', band: '5G',
      tx: 1024, rx: 2048, fixed: true, fixedIp: '10.20.30.60', fixedManaged: true
    },
    {
      mac: '26:0e:cf:e4:4d:f7', name: 'Tablet', ip: '10.20.30.70', band: '2.4G',
      tx: 1024, rx: 2048, fixed: false, fixedIp: '', fixedManaged: false
    }
  ];
  const dynamicRoot = view.render(dynamicData);
  document.body.append(dynamicRoot);

  const dynamicRemote = navTo(dynamicRoot, '远程');
  assert(dynamicRemote.textContent.includes('10.20.30.0/24'));
  assert(dynamicRemote.textContent.includes('http://10.20.30.1'));
  assert(dynamicRemote.textContent.includes('custom-router'));

  const dynamicStorage = navTo(dynamicRoot, '存储');
  assert(dynamicStorage.textContent.includes('smb://10.20.30.1/USB'));

  const dynamicDevices = navTo(dynamicRoot, '设备');
  assert(dynamicDevices.textContent.includes('50–80'));
  const dynamicRows = [...dynamicDevices.querySelectorAll('.ch-device')];
  const desktopRow = dynamicRows.find(row => row.textContent.includes('Desktop'));
  const tabletRow = dynamicRows.find(row => row.textContent.includes('Tablet'));
  desktopRow.querySelector('.ch-fix-trigger').click();
  const desktopEditor = desktopRow.querySelector('.ch-fix-editor');
  assert.equal(desktopEditor.querySelector('.ch-ip-prefix').textContent, '10.20.30.');
  assert.equal(desktopEditor.querySelector('.ch-ip-tail').placeholder, '50-80');
  tabletRow.querySelector('.ch-fix-trigger').click();
  const tabletEditor = tabletRow.querySelector('.ch-fix-editor');
  const tabletTail = tabletEditor.querySelector('.ch-ip-tail');
  assert.equal(tabletTail.value, '70');
  assert.equal(tabletTail.title, '只需输入最后三位（50–80）');

  const beforeDynamicFix = calls.length;
  tabletTail.value = '81';
  [...tabletEditor.querySelectorAll('button')].find(button => button.textContent === '保存').click();
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(
    calls.slice(beforeDynamicFix).filter(call => call[0] === 'change' && call[1] === 'fixip').length,
    0,
    'dynamic DHCP pool upper bound should reject out-of-range values'
  );
  tabletTail.value = '75';
  [...tabletEditor.querySelectorAll('button')].find(button => button.textContent === '保存').click();
  await new Promise(resolve => setTimeout(resolve, 40));
  const dynamicFixCall = calls.slice(beforeDynamicFix).find(call => call[0] === 'change' && call[1] === 'fixip');
  assert(dynamicFixCall);
  assert.equal(JSON.parse(dynamicFixCall[3]).ip, '10.20.30.75');
  await new Promise(resolve => setTimeout(resolve, 950));

  const countryActiveData = clone(fixture);
  countryActiveData.selected = 'CountryAuto';
  countryActiveData.countryAuto = '美国';
  countryActiveData.countryNow = '🇺🇸 美国洛杉矶1号';
  const countryActiveRoot = view.render(countryActiveData);
  document.body.append(countryActiveRoot);
  const countryActiveProxy = navTo(countryActiveRoot, '代理');
  const countryActiveNode = countryActiveProxy.querySelector('.ch-node.on');
  assert(countryActiveNode, 'country auto mode should highlight the actual node in use');
  assert(countryActiveNode.textContent.includes(countryActiveData.countryNow));
  assert(countryActiveNode.textContent.includes('正在使用'));
  countryActiveRoot.remove();

  const freshData = clone(fixture);
  freshData.nodes = [];
  freshData.countries = [];
  freshData.selected = '';
  freshData.auto = '';
  freshData.countryAuto = '';
  freshData.countryNow = '';
  freshData.stable = {};
  freshData.static = { available: false, loaded: false, checked: false, ok: false };
  const freshRoot = view.render(freshData);
  document.body.append(freshRoot);
  const freshProxy = navTo(freshRoot, '代理');
  assert(freshProxy.textContent.includes('暂无可用节点'));
  assert(freshProxy.textContent.includes('首次使用请导入兼容 Clash YAML 的 HTTPS 订阅地址'));
  assert(!freshProxy.textContent.includes('undefined'));
  assert([...freshProxy.querySelectorAll('button')].find(button => button.textContent.includes('重新测速')).disabled);
  assert.equal(freshProxy.querySelectorAll('a[href]').length, 0);

  const missingData = clone(fixture);
  missingData.lan = {
    ip: '172.16.5.1',
    prefix: '172.16.5.',
    subnet: '172.16.5.0/24',
    poolStart: 100,
    poolEnd: 249
  };
  missingData.tailscale = {
    installed: false,
    enabled: false,
    online: false,
    state: 'NotInstalled',
    ip: '',
    hostname: '',
    relay: '',
    peers: 0,
    subnet: '172.16.5.0/24',
    subnetApproved: false,
    authUrl: ''
  };
  const missingRoot = view.render(missingData);
  document.body.append(missingRoot);
  const missingRemote = navTo(missingRoot, '远程');
  assert(missingRemote.textContent.includes('尚未安装 Tailscale'));
  assert(missingRemote.textContent.includes('OpenWrt 软件包'));
  const missingSwitch = missingRemote.querySelector('.ch-check input[type=checkbox]');
  assert(missingSwitch && missingSwitch.disabled);
  assert.equal(missingRemote.querySelectorAll('.ch-stat-grid').length, 0);
  assert.equal(missingRemote.querySelectorAll('a[href]').length, 0);

  const maintenanceSource = fs.readFileSync(MAINTENANCE_FILE, 'utf8');
  const fanSource = fs.readFileSync(FAN_FILE, 'utf8');
  const trafficSource = fs.readFileSync(TRAFFIC_FILE, 'utf8');
  const rpcdSource = fs.readFileSync(RPCD_FILE, 'utf8');
  const initSource = fs.readFileSync(INIT_FILE, 'utf8');
  const sourceBetween = (source, start, end, label) => {
    const from = source.indexOf(start);
    assert(from >= 0, `${label || start} marker should exist`);
    const to = end ? source.indexOf(end, from + start.length) : -1;
    return source.slice(from, to >= 0 ? to : source.length);
  };
  const geminiStableBlock = sourceBetween(managerSource, "{key='gemini'", "{key='google'");
  for (const domain of [
    'antigravity.google',
    'aicode.googleapis.com',
    'cloudcode-pa.googleapis.com',
    'daily-cloudcode-pa.googleapis.com',
    'businessaicode.googleapis.com',
    'aiplatform.googleapis.com',
    'discoveryengine.googleapis.com',
    'cloudresourcemanager.googleapis.com',
    'accounts.google.com',
    'oauth2.googleapis.com',
    'sts.googleapis.com',
    'www.googleapis.com',
    'storage.googleapis.com',
    'rep.googleapis.com',
    'private.googleapis.com',
    'restricted.googleapis.com',
    'lh3.googleusercontent.com',
    'antigravity-hub-auto-updater-974169037036.us-central1.run.app',
    'antigravity-cli-auto-updater-974169037036.us-central1.run.app'
  ]) {
    assert(geminiStableBlock.includes(`'${domain}'`), `GeminiStable should include Antigravity endpoint ${domain}`);
  }

  assert(managerSource.includes('local function write_private') && managerSource.includes('write_private('),
    'private state writes should use write_private');
  const trafficCollectorBlock = sourceBetween(managerSource, 'local function collect_proxy_traffic', 'local function state');
  assert(trafficCollectorBlock.includes("api('/connections')") && trafficCollectorBlock.includes('sourceIP') &&
    trafficCollectorBlock.includes("name=='DIRECT'") && trafficCollectorBlock.includes('write_private(traffic_file'),
    'proxy traffic collector should accumulate only non-DIRECT connections per source IP');
  assert(managerSource.includes("c.proxyTx=math.max") && managerSource.includes("c.proxyRx=math.max") &&
    managerSource.includes("if arg[1]=='traffic' then collect_proxy_traffic()"),
    'status should expose proxy bytes and CLI should collect them');
  assert(managerSource.includes("interval=1800,tolerance=50,lazy=true") &&
    managerSource.includes("provider['health-check'].interval=3600"),
    'automatic node groups should test every 30 minutes while provider health checks remain hourly');
  const quicRejectAt = managerSource.indexOf("AND,((NETWORK,UDP),(DST-PORT,443)),REJECT");
  const cnSitesAt = managerSource.indexOf("RULE-SET,cn-sites,DIRECT");
  const nonCnAt = managerSource.indexOf("RULE-SET,non-cn,Pick");
  assert(quicRejectAt >= 0 && cnSitesAt >= 0 && nonCnAt >= 0 &&
    quicRejectAt < cnSitesAt && quicRejectAt < nonCnAt,
    'QUIC UDP/443 rejection should run before cn-sites and non-cn routing');
  const appleDirectAt = managerSource.indexOf('for _,d in ipairs(apple_direct_domains) do add(\'DOMAIN,\'..d..\',DIRECT\') end');
  assert(managerSource.includes("local apple_direct_domains={'amp-api-search-edge.apps.apple.com'}") &&
    appleDirectAt >= 0 && appleDirectAt < cnSitesAt && appleDirectAt < nonCnAt,
    'App Store search endpoint should be direct before cn-sites and non-cn routing in rule mode');
  assert(trafficSource.includes('flock -n 9') && trafficSource.includes('manager.lua traffic') &&
    trafficSource.includes('sleep 2'), 'traffic collector should be a single low-frequency background loop');
  assert(initSource.includes('/etc/homehub/traffic') && managerSource.includes("ok('/etc/homehub/traffic"),
    'boot and deployment should start the traffic collector');
  assert(managerSource.includes('chmod 600'), 'private writes should enforce mode 600');
  assert((managerSource.match(/curl[^\n]* -K /g) || []).length >= 1,
    'curl requests containing secrets should use configuration files');
  assert(managerSource.includes('--proto =https'), 'remote fetches and notifications should require HTTPS');
  assert(managerSource.includes('local function guard_begin') && managerSource.includes('local function guard_check'));
  assert(managerSource.includes('local function snapshot_create') && managerSource.includes('local function snapshot_delete'));
  assert(managerSource.includes("run('ls -1 '..q(snapshot_dir)..' 2>/dev/null'):gmatch('[^\\n]+')") &&
    !managerSource.includes("2>/dev/null').gmatch("),
    'snapshot listing should call string.gmatch as a method so status does not fail at runtime');
  assert(managerSource.includes('local function notify_validate_url'));
  assert(managerSource.includes('# homehub-maintenance') && managerSource.includes('/etc/homehub/maintenance'));
  assert(managerSource.includes('ensure_maintenance_cron'));
  assert(managerSource.includes('local function pending_url') && managerSource.includes('local function link_pending') &&
    managerSource.includes('local function boot_retry_pending'), 'pending markers should have explicit TTL guards');
  assert(managerSource.includes('boot-retry-at') && (managerSource.match(/os\.time\(\)-at>/g) || []).length >= 3,
    'stale link, subscription, and boot retry markers should expire');
  const guardRollbackBlock = sourceBetween(managerSource, 'local function guard_rollback', 'local function guard_heartbeat');
  assert(guardRollbackBlock.includes("os.remove(tmp..'temp.json')") && !guardRollbackBlock.includes("write(tmp..'temp.json'"),
    'guard rollback should discard temporary relay metadata instead of fake-restoring it');
  assert(guardRollbackBlock.includes('relayresume'), 'guard rollback should resume the saved active relay');
  const guardHealthyBlock = sourceBetween(managerSource, 'local function guard_healthy', 'local function guard_rollback');
  assert(guardHealthyBlock.includes('proxy_guard') && guardHealthyBlock.includes('internet_health'),
    'guard health checks should verify the proxy path when proxy guard is enabled');
  assert(guardHealthyBlock.includes('guard-seen') && guardHealthyBlock.includes('wifi_runtime_matches'),
    'restored Wi-Fi guard health should require matching SSIDs and a fresh heartbeat');
  const guardBeginBlock = sourceBetween(managerSource, 'local function guard_begin', 'local function guard_note_applied');
  assert(guardBeginBlock.includes('proxy_guard='), 'guard snapshots should record whether proxy health applies');
  const guardNoteBlock = sourceBetween(managerSource, 'local function guard_note_applied', 'local function guard_confirm');
  assert(guardNoteBlock.includes('proxyGuard') && guardNoteBlock.includes('m.proxy_guard='),
    'guard note should support updating proxy health after a restored mode is known');
  assert((managerSource.match(/network_guard_files,current_wifi_ssids\(\)/g) || []).length >= 4,
    'relay and wired changes should guard AP SSIDs and management reachability');
  const snapshotChangeBlock = sourceBetween(managerSource, 'local function snapshot_change', 'local function change');
  assert(snapshotChangeBlock.includes("os.remove(tmp..'temp.json')") && snapshotChangeBlock.includes('relayresume'),
    'snapshot restore should clear temp relay state and schedule relay resume');
  assert(snapshotChangeBlock.includes('expectedWifi=current_wifi_ssids()') &&
    snapshotChangeBlock.includes("guard_note_applied(token,10,expectedWifi,(prefs.mode or 'rule')~='direct')"),
    'snapshot restore should guard restored SSIDs and check proxy health based on restored mode');
  assert((snapshotChangeBlock.match(/local done,rbErr=guard_rollback/g) || []).length >= 3,
    'snapshot restore failure paths should check rollback results');
  const relayResumeCli = sourceBetween(managerSource, "if arg[1]=='relayresume'", "if arg[1]=='netdiag'");
  assert(relayResumeCli.includes('relay(v,false,true)') && relayResumeCli.includes('sleep 8'),
    'relayresume should reconnect the saved profile with bounded retry');
  const notifyValidateBlock = sourceBetween(managerSource, 'local function private_ipv4', 'local function notify_public');
  assert(notifyValidateBlock.includes('resolved_ipv4s') && notifyValidateBlock.includes('#ips==0') &&
    notifyValidateBlock.includes('未能解析为公网 IPv4 地址'), 'notification hosts should resolve to public IPv4 or fail');
  assert(!notifyValidateBlock.includes('if allowPrivate then return url,host,port'),
    'private notification hosts must still resolve before their IP is pinned');
  for (const reserved of [
    '(a==198 and (b==18 or b==19))',
    '(a==192 and b==0 and (c==0 or c==2))',
    '(a==203 and b==0 and c==113)'
  ]) {
    assert(notifyValidateBlock.includes(reserved), `notification validation should reject reserved range ${reserved}`);
  }
  const resolveBlock = sourceBetween(managerSource, 'local function resolved_ipv4s', 'local function private_ipv4');
  assert(resolveBlock.includes('kill -0') && resolveBlock.includes('sleep 1') && resolveBlock.includes('kill $p'),
    'notification DNS resolution should be bounded by an external timeout');
  assert(resolveBlock.includes('server') && resolveBlock.includes('nslookup -type=A'),
    'notification DNS resolver should support querying a trusted server directly');
  assert(notifyValidateBlock.includes("'223.5.5.5','119.29.29.29'") && notifyValidateBlock.includes('all_fake'),
    'fake-IP results should be retried against public DNS before rejecting a public notification host');
  const notifySendBlock = sourceBetween(managerSource, 'local function notify_send', 'local function notify_alert');
  assert(notifySendBlock.includes('--resolve') && notifySendBlock.includes('pinned'),
    'notification curl should pin the validated IP using --resolve');
  const notifyAlertBlock = sourceBetween(managerSource, 'local function notify_alert', 'local function notify_save');
  assert(notifyAlertBlock.includes('lastFail') && notifyAlertBlock.includes('st.fail[key]') &&
    /now-lastFail<\d+/.test(notifyAlertBlock), 'notification failures should use a short retry backoff');
  const notifySaveBlock = sourceBetween(managerSource, 'local function notify_save', 'local function notify_clear');
  assert(notifySaveBlock.includes('targetChanged') && notifySaveBlock.includes("os.remove(notify_state_file)"),
    'changing notification target should clear stale cooldown state');
  const periodicBlock = sourceBetween(managerSource, 'local function periodic', 'local function rebuild');
  assert(periodicBlock.includes('pcall(notification_checks)') && periodicBlock.includes('pcall(watchdog_run)'),
    'notification failures must not block watchdog maintenance');
  const durationBlock = sourceBetween(managerSource, 'local function duration_text', 'local function read_events');
  assert(durationBlock.includes('mins>=120') && durationBlock.includes("' 分钟'"),
    'event messages should format incident durations readably');
  const proxyHealthBlock = sourceBetween(managerSource, 'local function proxy_health', 'local function network_health');
  assert(proxyHealthBlock.includes('http://www.gstatic.com/generate_204') &&
    proxyHealthBlock.includes('http://cp.cloudflare.com/generate_204') &&
    proxyHealthBlock.includes('proxy_dns_health'),
    'proxy health checks should use multiple targets and separate DNS failures');
  assert(proxyHealthBlock.includes("return false,'core'") && proxyHealthBlock.includes("return false,'route'") &&
    proxyHealthBlock.includes("return false,'dns'") && proxyHealthBlock.includes("return false,'node'"),
    'proxy health checks should distinguish core, route, DNS, and node failures');
  const watchdogRunBlock = sourceBetween(managerSource, 'local function watchdog_run', 'local function netdiag_run');
  assert(watchdogRunBlock.includes('local visible=') && watchdogRunBlock.includes('st.offline_logged==true') &&
    watchdogRunBlock.includes('duration>=180') && watchdogRunBlock.includes('repaired'),
    'short transient network blips should stay out of the event log');
  assert(watchdogRunBlock.includes('原因：') && watchdogRunBlock.includes('持续 ') &&
    watchdogRunBlock.includes('期间已自动修复'),
    'recovery events should include failure reason, duration, and repair outcome');
  const nodeHealBlock = sourceBetween(watchdogRunBlock, "if reason=='node'", "elseif reason=='dns'");
  assert(nodeHealBlock.includes('refresh_proxy_line') && nodeHealBlock.includes('未重启核心') &&
    !nodeHealBlock.includes('/etc/init.d/homeproxy restart'),
    'node failures should refresh the active automatic group without restarting the proxy core');
  const dnsHealBlock = sourceBetween(watchdogRunBlock, "elseif reason=='dns'", "elseif reason=='core'");
  assert(dnsHealBlock.includes('/etc/init.d/dnsmasq restart') && dnsHealBlock.includes('cycle>=2') &&
    dnsHealBlock.includes('/etc/init.d/homeproxy restart'),
    'DNS failures should restart dnsmasq first and restart the core only after repeated failure');
  assert(managerSource.includes('if #lines<=120 then return end') &&
    managerSource.includes('for i=#lines-99,#lines'), 'event log must stay bounded');
  const ensureCronBlock = sourceBetween(managerSource, 'local function ensure_maintenance_cron', 'local function snapshot_meta');
  assert(ensureCronBlock.includes("not line:match('^%s*#')"), 'maintenance cron detection should ignore commented lines');
  const scheduleBlock = sourceBetween(managerSource, 'local function schedule(v)', 'local function diagnose');
  assert(scheduleBlock.includes("not line:match('^%s*#')") && scheduleBlock.includes('# homehub%-reboot%s*$'),
    'reboot schedule edits should only remove active HomeHub cron lines');
  const rebuildBlock = sourceBetween(managerSource, 'local function rebuild', 'local function subscribe');
  assert(rebuildBlock.includes("if not write_private(dir..'prefs',j.stringify(p))") &&
    rebuildBlock.includes("write_private(core..'config.yaml',prevConfig)") &&
    rebuildBlock.includes('保存偏好设置失败，已撤销本次配置修改'),
    'rebuild should roll back config.yaml when prefs persistence fails');
  const importBlock = sourceBetween(managerSource, 'local function import', 'local function wifi');
  assert(importBlock.includes('保存订阅地址失败，正在恢复原订阅') &&
    importBlock.includes("restore_manifest(snapshot_dir..'/'..sid..'/files'"),
    'subscription import should restore the previous state when base.json persistence fails');
  assert(managerSource.includes('tempValid=') && managerSource.includes('sensorError=') &&
    managerSource.includes('CPU 温度传感器读数异常'),
    'invalid temperatures should be reported as sensor errors instead of healthy zero readings');
  assert(managerSource.includes("k=='guardHeartbeat'") && managerSource.includes('guard=guard_public()'));
  assert(managerSource.includes("k=='snapshot'") && managerSource.includes("k=='notify'") &&
    managerSource.includes("k=='netdiag'") && managerSource.includes("k=='watchdog'") &&
    managerSource.includes("k=='thermal'") && managerSource.includes("k=='events'"));

  assert(maintenanceSource.includes('umask 077') && maintenanceSource.includes('exec 8>/var/run/homehub/maintenance.lock'));
  assert(maintenanceSource.includes('flock -n 8 || exit 0'), 'maintenance should avoid overlapping runs');
  assert(maintenanceSource.includes('/usr/libexec/rpcd/cudyhub maintain'), 'maintenance should invoke locked backend maintenance');
  assert(maintenanceSource.includes('maintenance-last'), 'maintenance should record its last successful pass');
  assert(maintenanceSource.includes('adsResume') && maintenanceSource.includes('homehub-last-backup'));
  assert(!fanSource.includes('72000'), 'fan helper must not hard-code a stale PWM value');
  assert(fanSource.includes('lua /etc/homehub/manager.lua thermal') && fanSource.includes('boost-until'),
    'fan helper should delegate thermal curve and boost timing to manager.lua');
  assert(rpcdSource.includes('flock') && rpcdSource.includes('/var/run/homehub/change.lock'),
    'rpcd change operations should be serialized with flock');
  assert(rpcdSource.includes('call)') && rpcdSource.includes('/etc/homehub/manager.lua "$@"'));
  const rpcdLockCase = sourceBetween(rpcdSource, 'case "$1" in', 'esac', 'rpcd lock case');
  assert(rpcdLockCase.includes('relayresume'), 'rpcd should expose relayresume for background reconnect');
  for (const operation of ['refresh', 'netdiag', 'probe-static']) {
    assert(!rpcdLockCase.includes(operation), `${operation} should not hold change.lock`);
  }
  assert(rpcdSource.includes('tries=') && /while \[ "\$tries" -lt \d+ \]/.test(rpcdSource) &&
    rpcdSource.includes('exit 75'), 'background rpcd operations should use bounded lock retry');
  assert(initSource.includes('/usr/libexec/rpcd/cudyhub init'), 'service boot should initialize HomeHub state');
  const cronInitBlock = sourceBetween(managerSource, "if arg[1]=='croninit'", "if arg[1]=='init'");
  assert(cronInitBlock.includes('/etc/init.d/homehub enable') && cronInitBlock.includes('/etc/init.d/homeusb enable'),
    'croninit should enable HomeHub boot recovery and USB startup for fresh installs');
  const deploySource = fs.readFileSync(DEPLOY_FILE, 'utf8');
  assert(deploySource.includes('/etc/init.d/homehub enable') && deploySource.includes('/etc/init.d/homeusb enable'),
    'full deploy should enable required boot services');
  assert(deploySource.includes('chown 0:0') && deploySource.includes('chmod 700 /etc/homehub'),
    'deploy should normalize ownership and protect the HomeHub config directory');
  assert(deploySource.includes('/etc/homehub/traffic') &&
    deploySource.includes('chmod 755 /etc/homehub/fan /etc/homehub/maintenance /etc/homehub/traffic'),
    'deploy should install and mark the traffic collector executable');
  assert((deploySource.match(/touch \/lib\/apk\/db\/installed/g) || []).length >= 2 &&
    deploySource.includes('/usr/lib/opkg/status'),
    'UI and full deploys should advance the LuCI resource version to invalidate cached scripts');
  assert(!deploySource.includes('croninit >/dev/null 2>&1 || true') &&
    deploySource.includes('grep -q "/etc/homehub/maintenance # homehub-maintenance"'),
    'deploy should fail if maintenance cron initialization does not take effect');
  const backupSource = fs.readFileSync(BACKUP_FILE, 'utf8');
  assert(backupSource.includes('[ -e "/$path" ]') && backupSource.includes('homehub-empty-backup.marker'),
    'backup should tolerate a blank router before first install');

  assert(!/\breplaceChildren\b/.test(viewSource), 'panel must not reference replaceChildren');
  assert(!/\breplaceAll\b/.test(viewSource), 'panel must not use replaceAll on older Safari');
  assert(!/\bstructuredClone\b/.test(viewSource), 'panel must not require structuredClone on older Safari');
  assert(!/\.at\s*\(/.test(viewSource), 'panel must not use Array.prototype.at on older Safari');
  assert(!/\?\./.test(viewSource), 'panel must not use optional chaining on older Safari');
  assert(!/\bserviceWorker\b/i.test(viewSource), 'PWA should not register a service worker');
  assert(viewSource.includes('#ch button.ch-node.on{background:var(--ch-surface);border-color:#2f8f5e;box-shadow:inset 0 0 0 1px #2f8f5e;color:var(--ch-text)}') &&
    viewSource.includes('grid-template-areas:"title up" "title down"') &&
    viewSource.includes('#ch .ch-traffic-down{grid-area:down}') &&
    viewSource.includes('#ch .ch-traffic-up{grid-area:up}') &&
    viewSource.includes('#ch .ch-device-info{min-width:0;flex:0 0 190px}') &&
    viewSource.includes('#ch .ch-device-meta{display:block;margin-top:2px;font-size:12px;color:var(--ch-muted);line-height:1.5;white-space:nowrap}') &&
    viewSource.includes('#ch .ch-traffic-grid{display:flex;align-items:stretch;gap:5px;min-width:0}') &&
    viewSource.includes('#ch .ch-device-toggles{display:flex;align-items:center;justify-content:flex-end;gap:16px;flex-wrap:wrap;flex:none;margin-left:auto}'),
    'traffic boxes should share a fixed column and the switches should stay at the far right');
  assert(!fs.existsSync(path.join(HOMEHUB_DIR, 'sw.js')), 'PWA assets should not ship a service worker');

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  assert.equal(manifest.name, 'HomeHub 控制中心');
  assert.equal(manifest.short_name, 'HomeHub');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.lang, 'zh-CN');
  assert.equal(manifest.theme_color, '#f5f5f5');
  assert.equal(manifest.background_color, '#f5f5f5');
  assert(manifest.start_url && manifest.id, 'manifest should define launch URL and id');
  assert(!Object.prototype.hasOwnProperty.call(manifest, 'service_worker'));
  const pngDimensions = file => {
    const bytes = fs.readFileSync(file);
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10],
      `${path.basename(file)} should be a valid PNG`);
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  };
  const manifestIconSpecs = [
    ['image/png', '192x192', 'any'],
    ['image/png', '512x512', 'any'],
    ['image/png', '512x512', 'maskable']
  ];
  for (const [type, sizes, purpose] of manifestIconSpecs) {
    const icon = manifest.icons.find(item => item.type === type && item.sizes === sizes && item.purpose === purpose);
    assert(icon, `manifest should include ${purpose} ${sizes} icon`);
    const iconFile = path.resolve(HOMEHUB_DIR, icon.src);
    assert(iconFile.startsWith(HOMEHUB_DIR + path.sep), 'manifest icons should stay inside the PWA asset directory');
    assert(fs.existsSync(iconFile), `missing manifest icon: ${icon.src}`);
    assert.deepEqual(pngDimensions(iconFile), sizes.split('x').map(Number), `${icon.src} dimensions should match manifest`);
  }
  assert.deepEqual(pngDimensions(path.join(HOMEHUB_DIR, 'icon-180.png')), [180, 180]);
  const iconSvg = fs.readFileSync(path.join(HOMEHUB_DIR, 'icon.svg'), 'utf8');
  assert(iconSvg.includes('<svg') && iconSvg.includes('viewBox="0 0 512 512"') && !iconSvg.includes('<script'));

  const pwaHarness = makeHarness(fixture);
  const pwaSelectors = [
    'link[rel="manifest"]',
    'meta[name="theme-color"]',
    'meta[name="apple-mobile-web-app-capable"]',
    'meta[name="mobile-web-app-capable"]',
    'meta[name="apple-mobile-web-app-status-bar-style"]',
    'meta[name="apple-mobile-web-app-title"]',
    'link[rel="apple-touch-icon"]',
    'link[rel="icon"][type="image/svg+xml"]'
  ];
  const pwaCounts = () => pwaSelectors.map(selector => document.head.querySelectorAll(selector).length);
  assert.deepEqual(pwaCounts(), pwaSelectors.map(() => 1), 'PWA head tags should be injected exactly once');
  pwaHarness.render();
  pwaHarness.render();
  assert.deepEqual(pwaCounts(), pwaSelectors.map(() => 1), 'repeated renders must not duplicate PWA head tags');
  const viewportMeta = document.head.querySelector('meta[name="viewport"]');
  assert(viewportMeta && /viewport-fit\s*=\s*cover/.test(viewportMeta.content));
  assert(viewportMeta.content.includes('width=device-width'));
  const manifestLink = document.head.querySelector('link[rel="manifest"]');
  assert(manifestLink.getAttribute('href').endsWith('/luci-static/resources/homehub/manifest.json'));
  assert.equal(document.head.querySelector('meta[name="theme-color"]').content, '#f5f5f5');
  assert.equal(document.head.querySelector('meta[name="apple-mobile-web-app-capable"]').content, 'yes');
  assert.equal(document.head.querySelector('meta[name="mobile-web-app-capable"]').content, 'yes');
  assert.equal(document.head.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]').content, 'default');
  assert.equal(document.head.querySelector('meta[name="apple-mobile-web-app-title"]').content, 'HomeHub');
  const appleIcon = document.head.querySelector('link[rel="apple-touch-icon"]');
  assert.equal(appleIcon.getAttribute('sizes'), '180x180');
  assert(appleIcon.getAttribute('href').endsWith('/luci-static/resources/homehub/icon-180.png'));
  const svgIcon = document.head.querySelector('link[rel="icon"][type="image/svg+xml"]');
  assert(svgIcon.getAttribute('href').endsWith('/luci-static/resources/homehub/icon.svg'));
  assert.equal(document.head.querySelectorAll('meta[name="viewport"]').length, 1);
  assert.equal(document.querySelectorAll('link[rel="service-worker"],script[src*="service-worker"],script[src*="sw.js"]').length, 0);
  pwaHarness.cleanup();

  assert(style.includes('min-height:100vh;min-height:100dvh'), 'PWA viewport height should keep a 100vh fallback');
  for (const edge of ['top', 'right', 'bottom', 'left']) {
    assert(style.includes('env(safe-area-inset-' + edge + ')'), `safe-area inset ${edge} should be respected`);
  }
  assert(style.includes('@media(max-width:600px)'));
  assert(style.includes('#ch input:not([type=checkbox]),#ch select,#ch textarea{font-size:16px}'),
    'mobile inputs should use 16px to avoid iOS focus zoom');
  assert(style.includes('#ch .ch-save-dock{display:grid;grid-template-columns:minmax(0,1fr) auto;'));
  assert(style.includes('position:fixed;left:0;right:0;bottom:0'));
  assert(style.includes('#ch .ch-save-dock[hidden]{display:none!important}'));
  assert(style.includes('#ch.ch-has-dock .ch-main{padding-bottom:calc(92px + env(safe-area-inset-bottom))}'));
  assert(style.includes('#ch.ch-has-dock .ch-toast{bottom:calc(78px + env(safe-area-inset-bottom))}'));
  for (const selector of ['.ch-guard-banner{display:grid', '.ch-event-row{display:grid', '.ch-snapshot-row{display:grid', '.ch-notify-numbers{display:grid']) {
    assert(style.includes('#ch ' + selector), `${selector} should use Grid instead of flex gap`);
  }

  const guardNow = Date.now();
  const guardData = clone(fixture);
  guardData.guard = {
    pending: true,
    id: 'guard-unready',
    kind: 'relay',
    summary: '切换无线中继',
    deadline: Math.floor(guardNow / 1000) + 90,
    ready: false
  };
  const guardHarness = makeHarness(guardData);
  const guardRoot = guardHarness.render();
  const guardBanner = guardRoot.querySelector('.ch-guard-banner');
  assert(guardBanner && !guardBanner.hidden, 'pending guard banner should be visible');
  assert.equal(guardBanner.parentElement, guardRoot.querySelector('.ch-main'));
  assert.equal(guardBanner.previousElementSibling, guardRoot.querySelector('.ch-topbar'),
    'guard banner should sit directly below topbar');
  assert(!guardRoot.querySelector('.ch-content').contains(guardBanner), 'guard banner should live outside page content');
  assert(/新连接配置生效中 · 剩余 (?:89|90) 秒/.test(guardBanner.textContent));
  assert(guardBanner.textContent.includes('切换无线中继'));
  const guardHeartbeats = changeCalls(guardHarness, 'guardHeartbeat');
  assert.deepEqual(guardHeartbeats[0], ['change', 'guardHeartbeat', 'guard-unready', ''],
    'pending guard should send an initial heartbeat');
  const guardSecondTimer = guardHarness.intervals.find(item => item.ms === 1000 && item.active);
  const guardPollTimer = guardHarness.intervals.find(item => item.ms === 5000 && item.active);
  assert(guardSecondTimer && guardPollTimer, 'guard should run 1-second countdown and 5-second refresh timers');
  await waitTick(15);
  assert.equal(changeCalls(guardHarness, 'guardHeartbeat').length, 1, 'heartbeats should be throttled within five seconds');
  const remainingBefore = Number((guardBanner.querySelector('.ch-guard-heading b').textContent.match(/剩余 (\d+) 秒/) || [])[1]);
  const realDateNow = Date.now;
  Date.now = () => guardNow + 10000;
  try {
    guardSecondTimer.fn();
  } finally {
    Date.now = realDateNow;
  }
  const remainingAfter = Number((guardBanner.querySelector('.ch-guard-heading b').textContent.match(/剩余 (\d+) 秒/) || [])[1]);
  assert(Number.isFinite(remainingAfter) && remainingAfter <= remainingBefore - 9,
    'countdown should update from the guard deadline');
  await withVisibleDocument(async () => {
    const statusBefore = guardHarness.calls.filter(call => call[0] === 'status').length;
    Date.now = () => guardNow + 6000;
    try {
      guardPollTimer.fn();
    } finally {
      Date.now = realDateNow;
    }
    await waitFor(() => guardHarness.calls.filter(call => call[0] === 'status').length > statusBefore,
      'pending guard should refresh status every five seconds');
  });
  assert.equal(changeCalls(guardHarness, 'guardHeartbeat').length, 2,
    'five-second guard refresh should send another heartbeat');
  navTo(guardRoot, '联网');
  assert.equal(guardRoot.querySelector('.ch-guard-banner'), guardBanner, 'guard banner element should survive page changes');
  assert(!guardBanner.hidden, 'guard banner should remain visible across pages');
  assert(!guardRoot.querySelector('.ch-content').contains(guardBanner));
  const guardConfirmBtn = guardBanner.querySelector('.ch-primary');
  assert.equal(guardConfirmBtn.textContent, '确认连接正常');
  assert.equal(guardConfirmBtn.disabled, true, 'unready guard should disable confirmation');
  confirmAnswer = true;
  guardConfirmBtn.click();
  await waitTick(10);
  assert.equal(changeCalls(guardHarness, 'guard', 'confirm').length, 0,
    'unready guard must not send a confirm RPC');
  const guardRollbackBtn = guardBanner.querySelector('.ch-danger');
  assert.equal(guardRollbackBtn.textContent, '立即回滚');
  guardRollbackBtn.click();
  await waitFor(() => changeCalls(guardHarness, 'guard', 'rollback').length === 1,
    'rollback should call the guard RPC');
  assert.deepEqual(changeCalls(guardHarness, 'guard', 'rollback')[0],
    ['change', 'guard', 'rollback', '{"id":"guard-unready"}']);
  await waitFor(() => guardBanner.hidden, 'successful rollback should hide the guard banner immediately');
  guardHarness.cleanup();

  const guardConfirmData = clone(fixture);
  guardConfirmData.guard = {
    pending: true,
    id: 'guard-ready',
    kind: 'wifi',
    summary: '修改本机 Wi-Fi',
    deadline: Math.floor(Date.now() / 1000) + 90,
    ready: true
  };
  const guardConfirmHarness = makeHarness(guardConfirmData);
  const guardConfirmRoot = guardConfirmHarness.render();
  const readyConfirmBtn = guardConfirmRoot.querySelector('.ch-guard-banner .ch-primary');
  assert(readyConfirmBtn && !readyConfirmBtn.disabled);
  readyConfirmBtn.click();
  await waitFor(() => changeCalls(guardConfirmHarness, 'guard', 'confirm').length === 1,
    'ready guard should send confirm RPC');
  assert.deepEqual(changeCalls(guardConfirmHarness, 'guard', 'confirm')[0],
    ['change', 'guard', 'confirm', '{"id":"guard-ready"}']);
  await waitFor(() => guardConfirmRoot.querySelector('.ch-guard-banner').hidden,
    'successful confirmation should update guard state immediately');
  guardConfirmHarness.cleanup();

  const thermalHarness = makeHarness(fixture);
  const thermalRoot = thermalHarness.render();
  await waitTick(15);
  const thermalHome = thermalRoot.querySelector('.ch-content');
  const thermalCard = findCard(thermalHome, '系统资源');
  assert(thermalCard);
  const fanRow = [...thermalCard.querySelectorAll('.ch-row')].find(row => row.textContent.includes('风扇与温控'));
  assert(fanRow && fanRow.textContent.includes('自动温控 55 / 65 / 72 / 80°C · 当前档位 2 / 4'));
  const thermalDetails = thermalCard.querySelector('details.ch-details');
  assert(thermalDetails && thermalDetails.querySelector('summary').textContent.includes('自定义温控阈值与风扇曲线'));
  assert.equal(thermalDetails.open, false);
  const thermalInputs = [...thermalDetails.querySelectorAll('input[type=number]')];
  assert.equal(thermalInputs.length, 5);
  assert.deepEqual(thermalInputs.map(control => control.value), ['55', '65', '72', '80', '3']);
  const thermalSaveBtn = [...thermalDetails.querySelectorAll('button')].find(button => button.textContent === '保存温控曲线');
  assert(thermalSaveBtn);
  const setThermalInputs = values => {
    thermalInputs.forEach((control, index) => {
      control.value = values[index];
      control.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
  };
  for (const testCase of [
    { values: ['55.5', '65', '72', '80', '3'], message: '温度阈值必须是整数摄氏度' },
    { values: ['50', '52', '60', '80', '3'], message: '相邻档位至少相差 3°C' },
    { values: ['76', '80', '85', '90', '3'], message: '安全范围为 40–90°C' },
    { values: ['55', '65', '72', '80', '9'], message: '回差需为 2 至 8°C 的整数' }
  ]) {
    const before = changeCalls(thermalHarness, 'thermal').length;
    setThermalInputs(testCase.values);
    thermalSaveBtn.click();
    await waitTick(10);
    assert.equal(changeCalls(thermalHarness, 'thermal').length, before,
      `invalid thermal values should not call RPC: ${testCase.values.join(',')}`);
    assert(thermalRoot.querySelector('.ch-toast').textContent.includes(testCase.message));
  }
  setThermalInputs(['50', '60', '70', '82', '4']);
  const beforeThermalSave = changeCalls(thermalHarness, 'thermal', 'save').length;
  thermalSaveBtn.click();
  await waitFor(() => changeCalls(thermalHarness, 'thermal', 'save').length > beforeThermalSave,
    'valid thermal settings should save');
  const thermalCall = changeCalls(thermalHarness, 'thermal', 'save')[0];
  assert.deepEqual(JSON.parse(thermalCall[3]), { thresholds: [50, 60, 70, 82], hysteresis: 4 });
  thermalHarness.cleanup();

  const sensorErrorData = clone(fixture);
  sensorErrorData.temp = 0;
  sensorErrorData.thermal = Object.assign({}, sensorErrorData.thermal, {
    temp: 0,
    tempValid: false,
    sensorError: '温度传感器读数异常'
  });
  const sensorErrorHarness = makeHarness(sensorErrorData);
  const sensorErrorRoot = sensorErrorHarness.render();
  await waitTick(15);
  const sensorErrorCard = findCard(sensorErrorRoot.querySelector('.ch-content'), '系统资源');
  const temperatureStat = [...sensorErrorCard.querySelectorAll('.ch-stat')]
    .find(item => item.textContent.includes('处理器温度'));
  assert(temperatureStat);
  assert.equal(temperatureStat.querySelector('b').textContent, '传感器异常');
  assert(!temperatureStat.textContent.includes('0.0°C'), 'invalid sensor readings should not render as 0.0°C');
  sensorErrorHarness.cleanup();

  const eventHarness = makeHarness(fixture);
  const eventRoot = eventHarness.render();
  await waitTick(15);
  const eventCard = findCard(eventRoot.querySelector('.ch-content'), '运行事件');
  assert(eventCard);
  assert(eventCard.textContent.includes('约 100 条'), 'event card should disclose automatic log trimming');
  const eventRows = [...eventCard.querySelectorAll('.ch-event-row')];
  assert.equal(eventRows.length, 4);
  assert.deepEqual(eventRows.map(row => row.querySelector('b').textContent), [
    '无线中继已连接',
    '已启用 90 秒配置保护：切换无线中继',
    'DNS 服务未运行，已尝试自动重启',
    'HomeHub 服务已启动'
  ], 'events should render newest first');
  assert(eventRows.every(row => row.querySelector('.ch-event-time').textContent.trim() !== '—'));
  const eventsClearBtn = [...eventCard.querySelectorAll('button')].find(button => button.textContent === '清空');
  assert(eventsClearBtn);
  const confirmStart = confirmMessages.length;
  confirmAnswer = false;
  const beforeClear = changeCalls(eventHarness, 'events', 'clear').length;
  eventsClearBtn.click();
  await waitTick(10);
  assert.equal(changeCalls(eventHarness, 'events', 'clear').length, beforeClear,
    'cancelled event clearing must not call RPC');
  assert.equal(eventCard.querySelectorAll('.ch-event-row').length, 4);
  confirmAnswer = true;
  eventsClearBtn.click();
  await waitFor(() => changeCalls(eventHarness, 'events', 'clear').length === 1, 'clearing events should call RPC');
  assert.deepEqual(changeCalls(eventHarness, 'events', 'clear')[0], ['change', 'events', 'clear', '']);
  await waitFor(() => eventRoot.querySelector('.ch-content').textContent.includes('暂无运行事件'),
    'cleared events should render the empty state');
  const clearedEventCard = findCard(eventRoot.querySelector('.ch-content'), '运行事件');
  assert(clearedEventCard.querySelector('button').disabled, 'clear button should disable when there are no events');
  assert(confirmMessages.slice(confirmStart).some(message => message.includes('清空全部运行事件')));
  eventHarness.cleanup();

  const diagHarness = makeHarness(fixture);
  const diagRoot = diagHarness.render();
  await waitTick(15);
  const diagContent = navTo(diagRoot, '联网');
  const diagCard = findCard(diagContent, '网络诊断与自愈');
  assert(diagCard);
  assert(diagCard.textContent.includes('出口与分流正常'));
  assert(diagCard.textContent.includes('上次诊断'));
  assert(diagCard.textContent.includes('203.0.113.10') && diagCard.textContent.includes('中国 · 上海'));
  assert(diagCard.textContent.includes('198.51.100.42') && diagCard.textContent.includes('美国 · 洛杉矶'));
  for (const label of ['国内直连', '国外代理', 'DNS 解析', 'OpenAI / Codex', 'Claude', 'Google', 'Gemini']) {
    assert(diagCard.textContent.includes(label), `network diagnostics should show ${label}`);
  }
  assert.equal(diagCard.querySelectorAll('.ch-diag-item').length, 7,
    'diagnostics should display direct/proxy/DNS checks and all stable services');
  const runDiagBtn = [...diagCard.querySelectorAll('button')].find(button => button.textContent.includes('运行网络诊断'));
  assert(runDiagBtn && !runDiagBtn.disabled);
  const beforeDiagRun = changeCalls(diagHarness, 'netdiag', 'run').length;
  runDiagBtn.click();
  runDiagBtn.click();
  await waitFor(() => changeCalls(diagHarness, 'netdiag', 'run').length === 1,
    'diagnostics should run once even on double click');
  await waitTick(25);
  assert.equal(changeCalls(diagHarness, 'netdiag', 'run').length, beforeDiagRun + 1);
  assert.deepEqual(changeCalls(diagHarness, 'netdiag', 'run')[0], ['change', 'netdiag', 'run', '']);
  await waitFor(() => {
    const card = findCard(diagRoot.querySelector('.ch-content'), '网络诊断与自愈');
    const button = card && [...card.querySelectorAll('button')].find(item => item.textContent.includes('运行网络诊断'));
    return !!(button && !button.disabled);
  }, 'diagnostic button should recover after request completes');
  let healSwitch = diagRoot.querySelector('.ch-heal-box input[type=checkbox]');
  assert(healSwitch && healSwitch.checked, 'self-heal should default to enabled');
  assert(diagRoot.querySelector('.ch-heal-box').textContent.includes('持续监测'));
  healSwitch.checked = false;
  healSwitch.dispatchEvent(new window.Event('change', { bubbles: true }));
  await waitFor(() => changeCalls(diagHarness, 'watchdog', 'off').length === 1,
    'turning self-heal off should call watchdog off');
  assert.deepEqual(changeCalls(diagHarness, 'watchdog', 'off')[0], ['change', 'watchdog', 'off', '']);
  await waitFor(() => {
    const control = diagRoot.querySelector('.ch-heal-box input[type=checkbox]');
    return control && control !== healSwitch && !control.checked && !control.disabled;
  }, 'self-heal toggle should remain off after saving');
  healSwitch = diagRoot.querySelector('.ch-heal-box input[type=checkbox]');
  healSwitch.checked = true;
  healSwitch.dispatchEvent(new window.Event('change', { bubbles: true }));
  await waitFor(() => changeCalls(diagHarness, 'watchdog', 'on').length === 1,
    'turning self-heal on should call watchdog on');
  assert.deepEqual(changeCalls(diagHarness, 'watchdog', 'on')[0], ['change', 'watchdog', 'on', '']);
  await waitFor(() => {
    const control = diagRoot.querySelector('.ch-heal-box input[type=checkbox]');
    return control && control !== healSwitch && control.checked && !control.disabled;
  }, 'self-heal toggle should remain on after saving');
  diagHarness.cleanup();

  const runningDiagData = clone(fixture);
  runningDiagData.netdiagRunning = true;
  const runningDiagHarness = makeHarness(runningDiagData);
  const runningDiagRoot = runningDiagHarness.render();
  await waitTick(15);
  const runningDiagContent = navTo(runningDiagRoot, '联网');
  const runningDiagCard = findCard(runningDiagContent, '网络诊断与自愈');
  const runningDiagBtn = [...runningDiagCard.querySelectorAll('button')].find(button => button.textContent.includes('诊断进行中'));
  assert(runningDiagBtn && runningDiagBtn.disabled, 'running diagnostic button should be disabled');
  const beforeRunningClick = changeCalls(runningDiagHarness, 'netdiag').length;
  runningDiagBtn.click();
  await waitTick(15);
  assert.equal(changeCalls(runningDiagHarness, 'netdiag').length, beforeRunningClick,
    'disabled diagnostic button must not send RPC');
  runningDiagHarness.cleanup();

  const pollHarness = makeHarness(fixture);
  const pollRoot = pollHarness.render();
  await waitTick(15);
  const pollTimer = pollHarness.intervals.find(item => item.ms === 5000 && item.active);
  assert(pollTimer, 'panel should register the five-second status poll');
  await withVisibleDocument(async () => {
    pollHarness.state.data.events = [
      { time: 1790000400, level: 'ok', kind: 'heal', message: '轮询刷新事件' }
    ];
    pollTimer.fn();
    await waitFor(() => pollRoot.querySelector('.ch-content').textContent.includes('轮询刷新事件'),
      'events should auto-refresh while home is visible and clean');

    navTo(pollRoot, '存储');
    pollHarness.state.data.snapshots = [
      { id: 'poll-snapshot', time: 1790000500, kind: 'wifi', summary: '轮询刷新快照' }
    ];
    pollTimer.fn();
    await waitFor(() => pollRoot.querySelector('.ch-content').textContent.includes('轮询刷新快照'),
      'snapshots should auto-refresh while storage is visible and clean');

    navTo(pollRoot, '联网');
    pollHarness.state.data.netdiag = {
      time: 1790000600,
      ok: true,
      summary: '轮询诊断正常',
      exit: {
        direct: { ip: '198.18.0.10', region: '上海' },
        proxy: { ip: '198.18.0.20', region: '洛杉矶' }
      },
      items: [{ id: 'dns', label: 'DNS 解析', state: 'ok', detail: '轮询刷新 DNS' }],
      services: []
    };
    pollHarness.state.data.netdiagRunning = false;
    pollTimer.fn();
    await waitFor(() => {
      const content = pollRoot.querySelector('.ch-content');
      return content.textContent.includes('轮询诊断正常') &&
        content.textContent.includes('198.18.0.10') &&
        content.textContent.includes('轮询刷新 DNS');
    }, 'network diagnostics should auto-refresh while networking is visible and clean');

    navTo(pollRoot, '首页');
    const thermalInput = findCard(pollRoot.querySelector('.ch-content'), '系统资源')
      .querySelector('details input[type=number]');
    thermalInput.value = '56';
    thermalInput.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert(!pollRoot.querySelector('.ch-save-dock').hidden, 'editing should keep the save dock visible');
    const statusBeforeEditPoll = pollHarness.calls.filter(call => call[0] === 'status').length;
    pollHarness.state.data.events = [
      { time: 1790000700, level: 'warn', kind: 'thermal', message: '编辑期间的轮询事件' }
    ];
    pollTimer.fn();
    await waitFor(() => pollHarness.calls.filter(call => call[0] === 'status').length > statusBeforeEditPoll,
      'poll should still read status while editing');
    await waitTick(20);
    assert(!pollRoot.querySelector('.ch-content').textContent.includes('编辑期间的轮询事件'),
      'dirty edits should not be replaced by a background repaint');
    navTo(pollRoot, '代理');
    navTo(pollRoot, '首页');
    assert(pollRoot.querySelector('.ch-content').textContent.includes('编辑期间的轮询事件'),
      'latest polled data should appear after leaving the edited page');

    navTo(pollRoot, '存储');
    pollHarness.state.data.guard = {
      pending: true,
      id: 'poll-guard',
      kind: 'network',
      summary: '轮询保护配置',
      deadline: Math.floor(Date.now() / 1000) + 90,
      ready: true
    };
    pollTimer.fn();
    await waitFor(() => {
      const banner = pollRoot.querySelector('.ch-guard-banner');
      return banner && !banner.hidden && banner.textContent.includes('轮询保护配置');
    }, 'guard changes should update the global banner regardless of page');
  });
  assert(changeCalls(pollHarness, 'guardHeartbeat').some(call => call[2] === 'poll-guard'));
  pollHarness.cleanup();

  const snapshotHarness = makeHarness(fixture, {
    change: (op, value) => {
      if (op === 'snapshot' && value === 'create') return { ok: true, id: 'manual-snap-001' };
      return { ok: true };
    }
  });
  const snapshotRoot = snapshotHarness.render();
  await waitTick(15);
  const snapshotContent = navTo(snapshotRoot, '存储');
  assert.equal(snapshotContent.querySelectorAll('.ch-card').length, 2,
    'snapshots must stay inside the existing storage cards');
  const backupCard = findCard(snapshotContent, '配置备份');
  assert(backupCard);
  const snapshotSection = backupCard.querySelector('.ch-snapshot-section');
  assert(snapshotSection, 'snapshot list should be integrated in the config backup card');
  assert(snapshotSection.textContent.includes('最多保留 6 份'));
  assert.equal(snapshotSection.querySelectorAll('.ch-snapshot-row').length, 2);
  assert(snapshotSection.textContent.includes('切换无线中继前自动快照'));
  assert(snapshotSection.textContent.includes('修改本机 Wi-Fi 前自动快照'));
  assert(!snapshotContent.textContent.includes('20261222-120000-abc123'), 'snapshot IDs should not be exposed in the UI');
  assert(!snapshotSection.textContent.includes('20261222-110000-def456'));
  const createSnapshotBtn = [...snapshotSection.querySelectorAll('button')].find(button => button.textContent === '立即创建快照');
  assert(createSnapshotBtn);
  createSnapshotBtn.click();
  await waitFor(() => changeCalls(snapshotHarness, 'snapshot', 'create').length === 1,
    'manual snapshot creation should call RPC');
  assert.deepEqual(changeCalls(snapshotHarness, 'snapshot', 'create')[0],
    ['change', 'snapshot', 'create', '{}']);
  await waitFor(() => snapshotRoot.querySelectorAll('.ch-snapshot-row').length === 3,
    'created snapshot should appear immediately');
  assert(snapshotRoot.querySelector('.ch-snapshot-row').textContent.includes('手动创建配置快照'));
  assert(!snapshotRoot.textContent.includes('manual-snap-001'));

  const findSnapshotRow = summary => [...snapshotRoot.querySelectorAll('.ch-snapshot-row')]
    .find(row => row.textContent.includes(summary));
  const snapshotConfirmStart = confirmMessages.length;
  confirmAnswer = false;
  let restoreRow = findSnapshotRow('切换无线中继前自动快照');
  assert(restoreRow);
  const beforeRestore = changeCalls(snapshotHarness, 'snapshot', 'restore').length;
  [...restoreRow.querySelectorAll('button')].find(button => button.textContent === '恢复').click();
  await waitTick(10);
  assert.equal(changeCalls(snapshotHarness, 'snapshot', 'restore').length, beforeRestore,
    'cancelled snapshot restore must not call RPC');
  confirmAnswer = true;
  restoreRow = findSnapshotRow('切换无线中继前自动快照');
  [...restoreRow.querySelectorAll('button')].find(button => button.textContent === '恢复').click();
  await waitFor(() => changeCalls(snapshotHarness, 'snapshot', 'restore').length === 1,
    'confirmed snapshot restore should call RPC');
  assert.deepEqual(changeCalls(snapshotHarness, 'snapshot', 'restore')[0],
    ['change', 'snapshot', 'restore', '{"id":"20261222-120000-abc123"}']);
  await snapshotHarness.flushLongTimers();
  await waitFor(() => snapshotRoot.querySelector('.ch-toast').textContent.includes('快照已恢复'),
    'snapshot restore should report completion');

  confirmAnswer = false;
  let deleteRow = findSnapshotRow('切换无线中继前自动快照');
  assert(deleteRow);
  const beforeDelete = changeCalls(snapshotHarness, 'snapshot', 'delete').length;
  [...deleteRow.querySelectorAll('button')].find(button => button.textContent === '删除').click();
  await waitTick(10);
  assert.equal(changeCalls(snapshotHarness, 'snapshot', 'delete').length, beforeDelete,
    'cancelled snapshot deletion must not call RPC');
  confirmAnswer = true;
  deleteRow = findSnapshotRow('切换无线中继前自动快照');
  [...deleteRow.querySelectorAll('button')].find(button => button.textContent === '删除').click();
  await waitFor(() => changeCalls(snapshotHarness, 'snapshot', 'delete').length === 1,
    'confirmed snapshot deletion should call RPC');
  assert.deepEqual(changeCalls(snapshotHarness, 'snapshot', 'delete')[0],
    ['change', 'snapshot', 'delete', '{"id":"20261222-120000-abc123"}']);
  await waitFor(() => !findSnapshotRow('切换无线中继前自动快照'), 'deleted snapshot should disappear immediately');
  const snapshotMessages = confirmMessages.slice(snapshotConfirmStart);
  assert(snapshotMessages.some(message => message.includes('恢复这份配置快照')));
  assert(snapshotMessages.some(message => message.includes('删除这份配置快照')));
  snapshotHarness.cleanup();

  const notifySecret = 'https://api.day.app/SECRET_PAGE_TOKEN';
  const notifyData = clone(fixture);
  notifyData.notify = {
    enabled: false,
    configured: true,
    provider: 'ntfy',
    allowPrivate: false,
    expiryDays: 7,
    trafficPercent: 90,
    offlineMinutes: 3,
    lastTest: 1790000000,
    lastError: '上次失败 ' + notifySecret,
    url: 'https://api.day.app/LEGACY_PRIVATE_FIELD'
  };
  const notifyHarness = makeHarness(notifyData);
  const notifyRoot = notifyHarness.render();
  await waitTick(15);
  let notifyContent = navTo(notifyRoot, '远程');
  let notifyCard = findCard(notifyContent, '通知提醒');
  assert(notifyCard, 'remote page should include notification settings');
  assert(notifyCard.textContent.includes('已配置 · 已关闭'));
  let notifyUrlInput = notifyCard.querySelector('.ch-notify-url');
  assert(notifyUrlInput);
  assert.equal(notifyUrlInput.type, 'password');
  assert.equal(notifyUrlInput.value, '');
  assert.equal(notifyUrlInput.getAttribute('autocomplete'), 'new-password');
  assert.equal(notifyUrlInput.getAttribute('value') || '', '', 'URL input should not carry a value attribute');
  assert.equal(notifyUrlInput.placeholder, '已配置，留空保持不变');
  assert(!notifyContent.textContent.includes('SECRET_PAGE_TOKEN'));
  assert(!notifyContent.textContent.includes('LEGACY_PRIVATE_FIELD'));
  assert(!notifyContent.innerHTML.includes('SECRET_PAGE_TOKEN'));
  assert(!notifyContent.innerHTML.includes('LEGACY_PRIVATE_FIELD'));
  assert(notifyCard.textContent.includes('（地址已隐藏）'), 'stored notification errors should be URL-masked');
  const providerOptions = [...notifyCard.querySelector('select').options].map(option => option.value);
  assert.deepEqual(providerOptions.slice().sort(), ['bark', 'ntfy']);
  assert(notifyCard.textContent.includes('ntfy') && notifyCard.textContent.includes('Bark'));
  let notifyButtons = [...notifyCard.querySelectorAll('button')];
  assert(!notifyButtons.find(button => button.textContent === '发送测试通知').disabled);
  assert(!notifyButtons.find(button => button.textContent === '清除通知地址').disabled);

  const notifySaveButton = [...notifyCard.querySelectorAll('button')].find(button => button.textContent === '保存通知设置');
  const beforeBlankSave = changeCalls(notifyHarness, 'notify', 'save').length;
  notifySaveButton.click();
  await waitFor(() => changeCalls(notifyHarness, 'notify', 'save').length > beforeBlankSave,
    'saving configured notification settings should call RPC');
  const blankNotifyPayload = JSON.parse(changeCalls(notifyHarness, 'notify', 'save')[0][3]);
  assert.deepEqual(blankNotifyPayload, {
    enabled: false,
    provider: 'ntfy',
    url: '',
    allowPrivate: false,
    expiryDays: 7,
    trafficPercent: 90,
    offlineMinutes: 3
  }, 'blank URL should be sent as empty to preserve the stored address');
  await waitFor(() => notifyRoot.querySelector('.ch-toast').textContent.includes('通知设置已保存'));

  notifyCard = findCard(notifyRoot.querySelector('.ch-content'), '通知提醒');
  const notifyBoxes = [...notifyCard.querySelectorAll('.ch-check input[type=checkbox]')];
  assert.equal(notifyBoxes.length, 2);
  notifyBoxes[0].checked = true;
  notifyBoxes[0].dispatchEvent(new window.Event('change', { bubbles: true }));
  notifyCard.querySelector('select').value = 'bark';
  notifyCard.querySelector('select').dispatchEvent(new window.Event('change', { bubbles: true }));
  notifyBoxes[1].checked = true;
  notifyBoxes[1].dispatchEvent(new window.Event('change', { bubbles: true }));
  const notifyNumbers = [...notifyCard.querySelectorAll('input[type=number]')];
  assert.equal(notifyNumbers.length, 3);
  [['14', 0], ['85', 1], ['10', 2]].forEach(([value, index]) => {
    notifyNumbers[index].value = value;
    notifyNumbers[index].dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  notifyUrlInput = notifyCard.querySelector('.ch-notify-url');
  const typedNotifyUrl = 'https://api.day.app/TYPED_SUCCESS_TOKEN';
  notifyUrlInput.value = typedNotifyUrl;
  notifyUrlInput.dispatchEvent(new window.Event('input', { bubbles: true }));
  const notifyDock = notifyRoot.querySelector('.ch-save-dock');
  assert(!notifyDock.hidden && notifyRoot.classList.contains('ch-has-dock'));
  const beforeTypedSave = changeCalls(notifyHarness, 'notify', 'save').length;
  notifyDock.querySelector('button').click();
  await waitFor(() => changeCalls(notifyHarness, 'notify', 'save').length > beforeTypedSave,
    'dock save should submit notification settings');
  const typedNotifyPayload = JSON.parse(changeCalls(notifyHarness, 'notify', 'save').pop()[3]);
  assert.deepEqual(typedNotifyPayload, {
    enabled: true,
    provider: 'bark',
    url: typedNotifyUrl,
    allowPrivate: true,
    expiryDays: 14,
    trafficPercent: 85,
    offlineMinutes: 10
  });
  await waitFor(() => notifyRoot.querySelector('.ch-save-dock').hidden &&
    notifyRoot.querySelector('.ch-toast').textContent.includes('通知设置已保存'));
  notifyCard = findCard(notifyRoot.querySelector('.ch-content'), '通知提醒');
  notifyUrlInput = notifyCard.querySelector('.ch-notify-url');
  assert.equal(notifyUrlInput.type, 'password');
  assert.equal(notifyUrlInput.value, '', 'saved URL should clear immediately');
  assert.equal(notifyUrlInput.placeholder, '已配置，留空保持不变');
  assert(!notifyRoot.textContent.includes('TYPED_SUCCESS_TOKEN'));
  assert(!notifyRoot.innerHTML.includes('TYPED_SUCCESS_TOKEN'));
  assert(!notifyRoot.textContent.includes('SECRET_PAGE_TOKEN'));
  assert(!notifyRoot.innerHTML.includes('SECRET_PAGE_TOKEN'));

  const testNotifyBtn = [...notifyCard.querySelectorAll('button')].find(button => button.textContent === '发送测试通知');
  assert(!testNotifyBtn.disabled);
  testNotifyBtn.click();
  await waitFor(() => changeCalls(notifyHarness, 'notify', 'test').length === 1,
    'test notification should call notify test');
  assert.deepEqual(changeCalls(notifyHarness, 'notify', 'test')[0], ['change', 'notify', 'test', '']);
  await waitFor(() => notifyRoot.querySelector('.ch-toast').textContent.includes('测试通知已发送'));

  notifyCard = findCard(notifyRoot.querySelector('.ch-content'), '通知提醒');
  const notifyConfirmStart = confirmMessages.length;
  confirmAnswer = false;
  const beforeClearNotify = changeCalls(notifyHarness, 'notify', 'clear').length;
  [...notifyCard.querySelectorAll('button')].find(button => button.textContent === '清除通知地址').click();
  await waitTick(10);
  assert.equal(changeCalls(notifyHarness, 'notify', 'clear').length, beforeClearNotify,
    'cancelled notification clear must not call RPC');
  confirmAnswer = true;
  notifyCard = findCard(notifyRoot.querySelector('.ch-content'), '通知提醒');
  [...notifyCard.querySelectorAll('button')].find(button => button.textContent === '清除通知地址').click();
  await waitFor(() => changeCalls(notifyHarness, 'notify', 'clear').length === 1,
    'confirmed notification clear should call RPC');
  assert.deepEqual(changeCalls(notifyHarness, 'notify', 'clear')[0], ['change', 'notify', 'clear', '']);
  await waitFor(() => {
    const card = findCard(notifyRoot.querySelector('.ch-content'), '通知提醒');
    if (!card) return false;
    const testButton = [...card.querySelectorAll('button')].find(button => button.textContent === '发送测试通知');
    const clearButton = [...card.querySelectorAll('button')].find(button => button.textContent === '清除通知地址');
    return card.querySelector('.ch-check input[type=checkbox]').checked === false &&
      testButton.disabled && clearButton.disabled;
  }, 'clearing notification URL should disable test/clear and default to off');
  assert(confirmMessages.slice(notifyConfirmStart).some(message => message.includes('清除通知地址')));
  notifyHarness.cleanup();

  const failedNotifyUrl = 'https://api.day.app/FAIL_SECRET/token-abc';
  const failedNotifyHarness = makeHarness(clone(fixture), {
    change: (op, value) => {
      if (op === 'notify' && value === 'save') return { error: '连接通知服务失败：' + failedNotifyUrl + '，请检查地址' };
      return { ok: true };
    }
  });
  const failedNotifyRoot = failedNotifyHarness.render();
  await waitTick(15);
  const failedNotifyContent = navTo(failedNotifyRoot, '远程');
  const failedNotifyCard = findCard(failedNotifyContent, '通知提醒');
  const failedNotifyInput = failedNotifyCard.querySelector('.ch-notify-url');
  failedNotifyInput.value = failedNotifyUrl;
  failedNotifyInput.dispatchEvent(new window.Event('input', { bubbles: true }));
  [...failedNotifyCard.querySelectorAll('button')].find(button => button.textContent === '保存通知设置').click();
  await waitFor(() => changeCalls(failedNotifyHarness, 'notify', 'save').length === 1,
    'failed notification save should reach RPC');
  await waitFor(() => failedNotifyRoot.querySelector('.ch-toast').textContent.includes('（地址已隐藏）'),
    'notification RPC errors should be URL-masked');
  const failedToast = failedNotifyRoot.querySelector('.ch-toast').textContent;
  assert(!failedToast.includes('FAIL_SECRET') && !failedToast.includes('api.day.app') && !failedToast.includes('https://'));
  assert(!failedNotifyRoot.textContent.includes('FAIL_SECRET'));
  assert(!failedNotifyRoot.innerHTML.includes('FAIL_SECRET'));
  failedNotifyHarness.cleanup();

  const dockHarness = makeHarness(fixture);
  const dockRoot = dockHarness.render();
  await waitTick(15);
  const saveDock = dockRoot.querySelector('.ch-save-dock');
  const saveDockLabel = dockRoot.querySelector('.ch-save-dock-label');
  assert(saveDock && saveDockLabel && saveDock.querySelector('button').textContent === '保存修改');
  const assertDockHidden = label => {
    assert.equal(saveDock.hidden, true, `${label} should hide the save dock`);
    assert.equal(dockRoot.classList.contains('ch-has-dock'), false, `${label} should remove dock spacing`);
  };
  const assertDockVisible = label => {
    assert.equal(saveDock.hidden, false, `${label} should show the save dock`);
    assert.equal(dockRoot.classList.contains('ch-has-dock'), true, `${label} should reserve dock spacing`);
    assert.equal(saveDockLabel.textContent, '有未保存修改');
  };
  assertDockHidden('initial');

  let dockContent = navTo(dockRoot, '规则');
  let ruleLists = [...dockContent.querySelectorAll('.ch-form-grid textarea')];
  ruleLists[0].value = 'dock-white.example';
  ruleLists[0].dispatchEvent(new window.Event('input', { bubbles: true }));
  assertDockVisible('rules dirty');
  navTo(dockRoot, '代理');
  assertDockHidden('page switch from rules');

  dockContent = navTo(dockRoot, '过滤');
  let filterToggle = dockContent.querySelector('input[type=checkbox]');
  filterToggle.checked = !filterToggle.checked;
  filterToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assertDockVisible('filter dirty');
  navTo(dockRoot, '设备');
  assertDockHidden('page switch from filter');

  dockContent = navTo(dockRoot, '设备');
  let deviceToggle = dockContent.querySelector('.ch-device-toggles input[type=checkbox]');
  deviceToggle.checked = !deviceToggle.checked;
  deviceToggle.dispatchEvent(new window.Event('change', { bubbles: true }));
  assertDockVisible('device dirty');
  navTo(dockRoot, '首页');
  assertDockHidden('page switch from devices');

  dockContent = navTo(dockRoot, '首页');
  let dockThermalInput = dockContent.querySelector('details.ch-details input[type=number]');
  dockThermalInput.value = '56';
  dockThermalInput.dispatchEvent(new window.Event('input', { bubbles: true }));
  assertDockVisible('thermal dirty');
  navTo(dockRoot, '远程');
  assertDockHidden('page switch from home');

  dockContent = navTo(dockRoot, '远程');
  let dockNotifyUrl = dockContent.querySelector('.ch-notify-url');
  dockNotifyUrl.value = 'https://ntfy.sh/dock-test';
  dockNotifyUrl.dispatchEvent(new window.Event('input', { bubbles: true }));
  assertDockVisible('notify dirty');
  navTo(dockRoot, '存储');
  assertDockHidden('page switch from remote');
  assert.equal(dockRoot.querySelector('.ch-save-dock'), saveDock, 'save dock should stay global');
  dockHarness.cleanup();

  const captureRuleSavePayload = async viaDock => {
    const harness = makeHarness(fixture);
    const panelRoot = harness.render();
    await waitTick(15);
    const page = navTo(panelRoot, '规则');
    const inputs = [...page.querySelectorAll('.ch-form-grid textarea')];
    inputs[0].value = 'compare-direct.example';
    inputs[0].dispatchEvent(new window.Event('input', { bubbles: true }));
    inputs[1].value = 'compare-block.example';
    inputs[1].dispatchEvent(new window.Event('input', { bubbles: true }));
    assert(!panelRoot.querySelector('.ch-save-dock').hidden);
    if (viaDock) {
      panelRoot.querySelector('.ch-save-dock button').click();
    } else {
      [...page.querySelectorAll('button')].find(button => button.textContent === '保存域名名单').click();
    }
    await waitFor(() => changeCalls(harness, 'policy').length === 1,
      `rules save via ${viaDock ? 'dock' : 'page button'} should call policy RPC`);
    const payload = JSON.parse(changeCalls(harness, 'policy')[0][3]);
    harness.cleanup();
    return payload;
  };
  const pageRulePayload = await captureRuleSavePayload(false);
  const dockRulePayload = await captureRuleSavePayload(true);
  assert.deepEqual(dockRulePayload, pageRulePayload,
    'save dock should submit the same payload as the page save button');
  assert.equal(dockRulePayload.white, 'compare-direct.example');
  assert.equal(dockRulePayload.black, 'compare-block.example');

  const oldBackendData = clone(fixture);
  for (const key of ['events', 'snapshots', 'snapshotMax', 'guard', 'thermal', 'notify', 'heal', 'netdiag', 'netdiagRunning']) {
    delete oldBackendData[key];
  }
  const oldBackendHarness = makeHarness(oldBackendData);
  const oldBackendRoot = oldBackendHarness.render();
  await waitTick(20);
  assert(oldBackendRoot.querySelector('.ch-guard-banner').hidden, 'missing guard state should keep banner hidden');
  for (const tab of [...oldBackendRoot.querySelectorAll('.ch-nav button')]) {
    tab.click();
    const content = oldBackendRoot.querySelector('.ch-content');
    assert(!content.textContent.includes('undefined'), `${tab.textContent} should not render undefined for old backend data`);
    assert(!content.textContent.includes('[object Object]'), `${tab.textContent} should not stringify objects`);
    if (tab.textContent.includes('首页')) {
      const card = findCard(content, '系统资源');
      const inputs = [...card.querySelectorAll('details input[type=number]')];
      assert.deepEqual(inputs.map(control => control.value), ['55', '65', '72', '80', '3']);
      assert(card.textContent.includes('自动温控 55 / 65 / 72 / 80°C'));
      assert(content.textContent.includes('暂无运行事件'));
      const clearBtn = [...content.querySelectorAll('button')].find(button => button.textContent === '清空');
      assert(clearBtn && clearBtn.disabled);
    }
    if (tab.textContent.includes('联网')) {
      assert(content.textContent.includes('尚未运行网络诊断'));
      const heal = content.querySelector('.ch-heal-box input[type=checkbox]');
      assert(heal && heal.checked);
      const diagButton = [...content.querySelectorAll('button')].find(button => button.textContent.includes('运行网络诊断'));
      assert(diagButton && !diagButton.disabled);
    }
    if (tab.textContent.includes('存储')) {
      assert(content.textContent.includes('暂无快照'));
      assert([...content.querySelectorAll('button')].some(button => button.textContent === '立即创建快照'));
    }
    if (tab.textContent.includes('远程')) {
      const card = findCard(content, '通知提醒');
      assert(card);
      const toggleBox = card.querySelector('.ch-check input[type=checkbox]');
      assert(toggleBox && !toggleBox.checked, 'notifications should default to off');
      const urlInput = card.querySelector('.ch-notify-url');
      assert(urlInput && urlInput.value === '');
      assert(urlInput.placeholder.includes('ntfy.sh'));
      assert([...card.querySelectorAll('button')].find(button => button.textContent === '发送测试通知').disabled);
      assert([...card.querySelectorAll('button')].find(button => button.textContent === '清除通知地址').disabled);
    }
  }
  oldBackendHarness.cleanup();

  if (originalConfirm === undefined) delete global.confirm;
  else global.confirm = originalConfirm;

  console.log('HomeHub panel checks passed');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
