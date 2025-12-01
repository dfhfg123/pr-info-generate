const DEFAULT_BASE_URL = 'https://api.siliconflow.cn/v1/chat/completions';

function fetchDiffText() {
  const url = PRUtils.parseLocationToDiffUrl();
  if (!url) return Promise.resolve('');
  return fetch(url, { headers: { 'Accept': 'text/plain' } })
    .then(function(res){ return res.ok ? res.text() : Promise.reject('diff fetch failed'); })
    .catch(function(){ return ''; });
}

function callLLM(cfg, messages, maxTokens) {
  const body = {
    model: cfg.model || 'moonshotai/Kimi-K2-Instruct-0905',
    messages,
    temperature: 0.2,
    max_tokens: maxTokens || 1536,
    response_format: { type: 'json_object' }
  };
  const url = (cfg.baseUrl || DEFAULT_BASE_URL).trim();
  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': cfg.apiKey ? `Bearer ${cfg.apiKey}` : ''
    },
    body: JSON.stringify(body)
  }).then(function(res){ return res.json(); })
    .then(function(json){
      const c = json && json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content ? json.choices[0].message.content : '';
      return c || '';
    });
}

function buildChunkPrompt(group) {
  const head = '你是资深代码审查助手。根据以下统一diff片段，输出该片段中每个文件的简明要点，力求覆盖主要功能变更、接口影响、兼容性风险。使用要点列表。';
  const parts = group.map(function(f, idx){ return `文件${idx+1}: ${f.filePath}\n${f.text}`; }).join('\n\n');
  const tail = '输出格式：每个文件以"-"列出3-6条要点，避免赘述。';
  return [
    { role: 'system', content: head },
    { role: 'user', content: parts + '\n' + tail }
  ];
}

function buildFinalPrompt(outline, chunkSummaries) {
  const tpl = PRUtils.pickDescriptionTemplate();
  const rules = `仅依据提供的概览与要点生成PR标题与描述；禁止编造与未出现的内容；禁止出现品牌、服务商、模型名称等营销措辞；标题需包含变更类型(如 feat/fix/chore)与范围；描述按 ${tpl.join('、')} 结构组织；只返回JSON对象，包含title与description。`;
  const content = `概览:\n${outline}\n\n要点:\n${chunkSummaries.join('\n\n')}\n\n请按照规则返回JSON。`;
  return [
    { role: 'system', content: '你是资深PR撰写助手，输出必须严格遵守用户规则并避免营销化语言。' },
    { role: 'user', content: rules + '\n\n' + content }
  ];
}

function extractJSON(text) {
  if (!text) return { title: '', description: '' };
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return { title: text.split('\n')[0] || '', description: text };
  return Promise.resolve().then(function(){ return JSON.parse(m[0]); }).catch(function(){ return { title: text.split('\n')[0] || '', description: text }; });
}

function summarizeDiff(cfg, diffText) {
  const files = PRUtils.splitUnifiedDiff(diffText);
  if (!files.length) {
    const quick = '未获取到diff，建议在Compare页面使用。';
    return Promise.resolve({ title: 'chore: 更新', description: quick });
  }
  const outline = PRUtils.buildOutline(files);
  const limit = Math.max(1024, (cfg.inputLimit || 28000) - 2048);
  const groups = PRUtils.groupChunks(files, limit);
  const tasks = groups.map(function(g){ return callLLM(cfg, buildChunkPrompt(g), 1024); });
  return Promise.all(tasks).then(function(resList){
    const finalPrompt = buildFinalPrompt(outline, resList);
    return callLLM(cfg, finalPrompt, 1536).then(function(resp){ return extractJSON(resp); });
  });
}

function fillFields(title, description) {
  const els = PRUtils.getPRInputs();
  PRUtils.setInputValue(els.titleEl, title);
  PRUtils.setInputValue(els.bodyEl, description);
}

chrome.runtime.onMessage.addListener(function(msg, sender, sendResponse){
  if (!PRUtils.isGithubPRPage()) { sendResponse({ ok: false, error: 'not_pr_page' }); return false; }
  if (msg && msg.type === 'preview') {
    PRUtils.readConfig().then(function(cfg){
      fetchDiffText().then(function(text){
        summarizeDiff(cfg, text).then(function(r){ sendResponse({ ok: true, data: r }); });
      });
    });
    return true;
  }
  if (msg && msg.type === 'apply') {
    PRUtils.readConfig().then(function(cfg){
      fetchDiffText().then(function(text){
        summarizeDiff(cfg, text).then(function(r){ fillFields(r.title, r.description); sendResponse({ ok: true, data: r }); });
      });
    });
    return true;
  }
  sendResponse({ ok: false });
  return false;
});
