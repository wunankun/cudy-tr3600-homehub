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
const LUCI_FILE = path.join(ROOT, 'tests/vendor/luci.js');
const FIXTURE_FILE = path.join(__dirname, 'fixtures/status.sample.json');

const dom = new JSDOM('<body data-page="admin-homehub"></body>', { url: 'https://192.168.88.1/' });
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
    mac: '3a:f3:f7:ea:ac:18', name: 'Mac', ip: '192.168.88.156', band: '5G',
    tx: 1024, rx: 2048, fixed: true, fixedIp: '192.168.88.156', fixedManaged: true
  },
  {
    mac: '26:0e:cf:e4:4d:f7', name: 'iPhone', ip: '192.168.88.207', band: '2.4G',
    tx: 1024, rx: 2048, fixed: false, fixedIp: '', fixedManaged: false
  }
];
fixture.direct = '';
fixture.adsBypass = [];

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

  const nav = [...root.querySelectorAll('.ch-nav button')];
  assert.equal(nav.length, 8);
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

    if (isHome) {
      assert(content.textContent.includes('一键体检与自动修复'));
      assert(content.textContent.includes('服务固定节点'));
    }

    if (tab.textContent.includes('联网')) {
      [...content.querySelectorAll('button')].find(button => button.textContent.includes('扫描')).click();
      await new Promise(resolve => setTimeout(resolve, 50));
      assert(content.textContent.includes('test'));
    }

    if (tab.textContent.includes('代理')) {
      assert(content.querySelectorAll('.ch-node').length > 1);
      const autoCards = [...content.querySelectorAll('.ch-auto-grid > .ch-auto-card')];
      assert.equal(autoCards.length, 2);
      const stableRows = [...content.querySelectorAll('.ch-stable-row')];
      assert.equal(stableRows.length, 4);
      assert.deepEqual(stableRows.map(row => row.dataset.stable), ['openai', 'claude', 'google', 'gemini']);
      assert(content.textContent.includes('服务固定节点开关'));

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
    }

    if (tab.textContent.includes('过滤')) {
      assert(content.textContent.includes('按设备跳过广告过滤'));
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
      assert.equal(JSON.parse(fixCall[3]).ip, '192.168.88.208');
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
      assert(payload.direct.split(',').includes('192.168.88.156'));
      assert(payload.adsBypass.includes('192.168.88.156'));
    }

    if (tab.textContent.includes('USB')) {
      assert(content.textContent.includes('未检测到 USB 设备') || content.textContent.includes('USB 状态'));
      assert(content.textContent.includes('允许局域网写入'));
      assert(content.textContent.includes('配置备份'));
      assert(content.textContent.includes('导出配置备份'));
    }
  }

  console.log('HomeHub panel checks passed');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
