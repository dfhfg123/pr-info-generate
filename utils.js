const CFG_KEY = 'pr_assistant_cfg';

function readConfig() {
  const def = {
    baseUrl: 'https://api.siliconflow.cn/v1/chat/completions',
    apiKey: '',
    model: 'moonshotai/Kimi-K2-Instruct-0905',
    inputLimit: 28000
  };
  const p = new Promise(function(resolve){
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get([CFG_KEY], function(v){
        const cfg = v && v[CFG_KEY] ? v[CFG_KEY] : def;
        resolve(Object.assign({}, def, cfg));
      });
    } else {
      const raw = localStorage.getItem(CFG_KEY);
      const cfg = raw ? JSON.parse(raw) : def;
      resolve(Object.assign({}, def, cfg));
    }
  });
  return p;
}

function saveConfig(cfg) {
  const p = new Promise(function(resolve){
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({[CFG_KEY]: cfg}, function(){ resolve(true); });
    } else {
      localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
      resolve(true);
    }
  });
  return p;
}

function estimateTokens(str) {
  const c = str ? str.length : 0;
  return Math.ceil(c / 4);
}

function splitUnifiedDiff(diffText) {
  if (!diffText) return [];
  const parts = diffText.split('\ndiff --git ');
  const list = [];
  for (let i = 0; i < parts.length; i++) {
    const t = parts[i];
    if (!t) continue;
    const head = t.split('\n')[0];
    const m = head.match(/a\/(.*?) b\/(.*)/);
    const fp = m && (m[2] || m[1]) ? (m[2] || m[1]) : head.trim();
    const body = t.includes('\n') ? t.substring(t.indexOf('\n') + 1) : '';
    const additions = (body.match(/^\+[^+]/gm) || []).length;
    const deletions = (body.match(/^-[^-]/gm) || []).length;
    list.push({ filePath: fp, text: body, additions, deletions });
  }
  return list;
}

function groupChunks(files, tokenLimit) {
  const groups = [];
  let cur = [];
  let curTok = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const t = estimateTokens(f.text);
    if (t >= tokenLimit) {
      const sliceLen = Math.floor(tokenLimit * 4 * 0.95);
      const slice = f.text.slice(0, sliceLen);
      groups.push([{ filePath: f.filePath, text: slice, additions: f.additions, deletions: f.deletions }]);
      cur = [];
      curTok = 0;
    } else if (curTok + t > tokenLimit) {
      if (cur.length) groups.push(cur);
      cur = [f];
      curTok = t;
    } else {
      cur.push(f);
      curTok += t;
    }
  }
  if (cur.length) groups.push(cur);
  return groups;
}

function getPRInputs() {
  const titleEl = document.querySelector('input[name="pull_request[title]"]') || document.querySelector('#pull_request_title') || document.querySelector('input[placeholder="Add a title"]');
  const bodyEl = document.querySelector('textarea[name="pull_request[body]"]') || document.querySelector('#pull_request_body') || document.querySelector('textarea[placeholder*="description"]');
  return { titleEl, bodyEl };
}

function setInputValue(el, val) {
  if (!el) return;
  el.value = val;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function parseLocationToDiffUrl() {
  const href = window.location.href.split('#')[0];
  if (href.includes('/compare/')) return href.replace(/\?.*/, '') + '.diff';
  const m = href.match(/https:\/\/github\.com\/(.*?)\/(.*?)\/pull\/(\d+)/);
  if (m) return href.replace(/\?.*/, '') + '.diff';
  return '';
}

function buildOutline(files) {
  const items = files.map(function(f){ return `- ${f.filePath} (+${f.additions}/-${f.deletions})`; });
  return items.join('\n');
}

function pickDescriptionTemplate() {
  return [
    '变更概览',
    '变更细节',
    '兼容性与风险',
    '测试与验证',
    '影响范围与后续计划'
  ];
}

function isGithubPRPage() {
  const p = location.pathname;
  return p.includes('/compare/') || p.includes('/pull/new/') || /\/pull\/(\d+)/.test(p);
}

if (typeof window !== 'undefined') {
  window.PRUtils = {
    readConfig,
    saveConfig,
    estimateTokens,
    splitUnifiedDiff,
    groupChunks,
    getPRInputs,
    setInputValue,
    parseLocationToDiffUrl,
    buildOutline,
    pickDescriptionTemplate,
    isGithubPRPage
  };
}
