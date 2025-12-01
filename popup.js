function setVal(id, v){ var el = document.getElementById(id); if (el) el.value = v || ''; }
function getVal(id){ var el = document.getElementById(id); return el ? el.value.trim() : ''; }

function load(){
  if (window.PRUtils) {
    PRUtils.readConfig().then(function(cfg){
      setVal('baseUrl', cfg.baseUrl);
      setVal('apiKey', cfg.apiKey);
      setVal('model', cfg.model);
      setVal('inputLimit', String(cfg.inputLimit || 28000));
    });
  }
}

function save(){
  var cfg = {
    baseUrl: getVal('baseUrl') || 'https://api.siliconflow.cn/v1/chat/completions',
    apiKey: getVal('apiKey'),
    model: getVal('model') || 'moonshotai/Kimi-K2-Instruct-0905',
    inputLimit: Number(getVal('inputLimit') || '28000')
  };
  PRUtils.saveConfig(cfg).then(function(){
    notify('设置已保存');
  });
}

function activeTab(cb){ chrome.tabs.query({active:true,currentWindow:true}, function(tabs){ cb(tabs && tabs[0]); }); }

function setStatus(text){ var el = document.getElementById('status'); if (el) el.textContent = text || ''; }
function setBusy(b){
  var pv = document.getElementById('preview');
  var ap = document.getElementById('apply');
  var sv = document.getElementById('save');
  [pv,ap,sv].forEach(function(btn){ if (btn) btn.disabled = !!b; });
}
function notify(text){ setStatus(text); }

function preview(){
  setBusy(true);
  setStatus('正在生成…');
  chrome.runtime.sendMessage({ type: 'preview' }, function(res){
    var err = chrome.runtime.lastError;
    if (err) { setStatus('后台不可用'); setBusy(false); return; }
    if (!res || !res.ok) { setStatus('生成失败' + (res && res.error ? '：'+res.error : '')); setBusy(false); return; }
    var d = res.data || { title: '', description: '' };
    setVal('previewTitle', d.title || '');
    document.getElementById('previewDesc').value = d.description || '';
    setStatus('生成完成');
    setBusy(false);
  });
}

function apply(){
  setBusy(true);
  setStatus('正在生成并填入…');
  chrome.runtime.sendMessage({ type: 'apply' }, function(res){
    var err = chrome.runtime.lastError;
    if (err) { setStatus('后台不可用'); setBusy(false); return; }
    if (!res || !res.ok) { setStatus('填充失败' + (res && res.error ? '：'+res.error : '')); setBusy(false); return; }
    var d = res.data || { title: '', description: '' };
    setVal('previewTitle', d.title || '');
    document.getElementById('previewDesc').value = d.description || '';
    setStatus('已填入');
    setBusy(false);
  });
}

document.addEventListener('DOMContentLoaded', function(){
  load();
  document.getElementById('save').addEventListener('click', save);
  document.getElementById('preview').addEventListener('click', preview);
  document.getElementById('apply').addEventListener('click', apply);
});
