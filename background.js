function isGithubPR(url) {
  if (!url) return false;
  try {
    var u = new URL(url);
    if (u.host !== 'github.com') return false;
    var p = u.pathname;
    return p.includes('/compare/') || p.includes('/pull/new/') || /\/pull\/(\d+)/.test(p);
  } catch(e) {
    return false;
  }
}

function ensureInjected(tabId) {
  return chrome.scripting.executeScript({ target: { tabId: tabId }, files: ['utils.js'] })
    .then(function(){ return chrome.scripting.executeScript({ target: { tabId: tabId }, files: ['content.js'] }); })
    .catch(function(){ return Promise.resolve(); });
}

function sendToTab(tabId, payload) {
  return new Promise(function(resolve){
    chrome.tabs.sendMessage(tabId, payload, function(res){
      var err = chrome.runtime.lastError;
      if (err || !res) resolve({ ok: false, error: err ? err.message : 'no_receiver' });
      else resolve(res);
    });
  });
}

chrome.runtime.onMessage.addListener(function(msg, sender, sendResponse){
  if (!msg || (msg.type !== 'preview' && msg.type !== 'apply')) return;
  chrome.tabs.query({ active: true, currentWindow: true }, function(tabs){
    var tab = tabs && tabs[0];
    if (!tab || !isGithubPR(tab.url)) { sendResponse({ ok: false, error: 'not_pr_page' }); return; }
    sendToTab(tab.id, { type: msg.type }).then(function(res){
      if (res && res.ok) { sendResponse(res); return; }
      ensureInjected(tab.id).then(function(){
        sendToTab(tab.id, { type: msg.type }).then(function(res2){ sendResponse(res2); });
      });
    });
  });
  return true;
});
