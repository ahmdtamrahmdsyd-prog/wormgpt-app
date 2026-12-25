(function () {
  try {
    if (window.__wormInit) return;
    window.__wormInit = true;
    var cfg = {};
    try { cfg = JSON.parse(__CFG__); } catch (e) { cfg = {}; }
    window.__wormCfg = cfg;
    var token = __TOKEN__;
    var GW = 'mido-ai-gateway.main456891.workers.dev';
    var relay = (cfg && cfg.relay) ? String(cfg.relay) : '';
    var of = window.fetch ? window.fetch.bind(window) : null;

    function tokenNow() {
      try {
        if (window.WormNative && window.WormNative.token) {
          var t = window.WormNative.token();
          if (t) return t;
        }
      } catch (e) {}
      return token;
    }

    function bgNow() {
      try {
        if (window.WormNative && window.WormNative.isFg) return window.WormNative.isFg() === 0;
      } catch (e) {}
      return document.visibilityState !== 'visible';
    }

    function ownerNow() {
      try {
        var w = window.__midoWho;
        if (w && w.uid) return String(w.uid);
      } catch (e) {}
      return 'guest';
    }

    // المحادثة المفتوحة دلوقتي على الموقع (الموقع بيحفظها في localStorage)
    function chatNow() {
      var owner = ownerNow();
      try {
        var v = localStorage.getItem('mido.active.' + owner);
        if (v) return String(v);
      } catch (e) {}
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf('mido.active.') === 0) {
            var x = localStorage.getItem(k);
            if (x) return String(x);
          }
        }
      } catch (e) {}
      return '';
    }

    function clearPending() {
      try {
        if (window.WormNative && window.WormNative.clearPendingChat) window.WormNative.clearPendingChat();
      } catch (e) {}
    }

    function pendingReplyNow() {
      try {
        if (window.WormNative && window.WormNative.pendingReply) return String(window.WormNative.pendingReply() || '');
      } catch (e) {}
      return '';
    }

    // الرد نفسه: الإشعار شايل نص رد الموديل، بنحطه في المحادثة قبل ما الموقع يقوم
    function applyReply(chatId, reply) {
      if (!chatId || !reply) return;
      var txt = String(reply);
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (!k || k.indexOf('mido.conv.') !== 0) continue;
          var arr;
          try { arr = JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { continue; }
          if (!(arr instanceof Array)) continue;
          for (var j = 0; j < arr.length; j++) {
            var c = arr[j];
            if (!c || c.id !== chatId) continue;
            var msgs = c.msgs instanceof Array ? c.msgs : [];
            var dup = false;
            for (var q = Math.max(0, msgs.length - 3); q < msgs.length; q++) {
              var mm = msgs[q];
              if (mm && mm.who === 'bot' && String(mm.text || '').trim() === txt.trim()) { dup = true; break; }
            }
            if (!dup) {
              msgs.push({ who: 'bot', text: txt, code: false, prompt: '', at: Date.now() });
              c.msgs = msgs;
              c.updated = Date.now();
              try { localStorage.setItem(k, JSON.stringify(arr)); } catch (e) {}
            }
            return;
          }
        }
      } catch (e) {}
    }

    function pendingNow() {
      try {
        if (window.WormNative && window.WormNative.pendingChat) return String(window.WormNative.pendingChat() || '');
      } catch (e) {}
      return '';
    }

    // فتح محادثة معيّنة جوه الموقع من غير أي تعديل على ملفاته:
    // بنقرا قايمة محادثات الموقع من localStorage وندوس على صف المحادثة نفسه
    function openChat(id) {
      if (!id) return;
      var tries = 0;
      var stop = false;
      var tick = function () {
        if (stop) return;
        tries += 1;
        try {
          var owner = ownerNow();
          var list = [];
          try { list = JSON.parse(localStorage.getItem('mido.conv.' + owner) || '[]') || []; } catch (e) { list = []; }
          if (!(list instanceof Array)) list = [];
          var idx = -1, title = '';
          for (var i = 0; i < list.length; i++) {
            var c = list[i];
            if (c && c.id === id) {
              idx = i;
              title = String(c.title || '');
              break;
            }
          }
          var rows = document.querySelectorAll('#convList .conv');
          var want = 0;
          for (var w = 0; w < list.length; w++) {
            var cc = list[w];
            if (cc && cc.msgs instanceof Array && cc.msgs.length) want++;
          }
          var target = null;
          if (idx >= 0 && rows.length === want) {
            var same = [];
            for (var r = 0; r < rows.length; r++) {
              var st = rows[r].querySelector('strong');
              if (st && title && st.textContent === title) same.push(rows[r]);
            }
            if (same.length === 1) target = same[0];
            else if (same.length > 1 && rows[idx]) target = rows[idx];
            else if (rows[idx]) target = rows[idx];
          }
          if (target) {
            target.click();
            var nowId = '';
            try { nowId = localStorage.getItem('mido.active.' + owner) || ''; } catch (e) {}
            if (nowId === id) {
              stop = true;
              clearPending();
              return;
            }
          }
        } catch (e) {}
        if (tries > 60) {
          stop = true;
          clearPending();
          return;
        }
        setTimeout(tick, 400);
      };
      setTimeout(tick, 60);
    }

    try {
      window.__wormOpenChat = openChat;
      window.__wormApplyReply = applyReply;
    } catch (e) {}


    // إخفاء إن ده موقع: ممنوع تحديد النص، ممنوع الهايلايت الأزرق، ممنوع قايمة الضغط المطول، وممنوع الزووم
    var LOOK_CSS = [
      'html,body,body *{-webkit-user-select:none!important;user-select:none!important;',
      '-webkit-touch-callout:none!important;-webkit-tap-highlight-color:transparent!important;}',
      'input,textarea,select,[contenteditable="true"],[contenteditable=""]{-webkit-user-select:text!important;',
      'user-select:text!important;-webkit-touch-callout:default!important;}',
      'pre.code,pre.code *,.code-wrap,.code-wrap *,.code,.code *{-webkit-user-select:text!important;',
      'user-select:text!important;-webkit-touch-callout:default!important;}',
      'html{-webkit-text-size-adjust:100%!important;text-size-adjust:100%!important;}',
      'html,body{touch-action:pan-x pan-y!important;}'
    ].join('');

    function installLook() {
      try {
        var head = document.head || document.documentElement;
        if (!head) return false;
        if (!document.getElementById('__wormlook')) {
          var st = document.createElement('style');
          st.id = '__wormlook';
          st.type = 'text/css';
          st.appendChild(document.createTextNode(LOOK_CSS));
          head.appendChild(st);
        }
        var m = document.querySelector('meta[name=viewport]');
        if (!m) {
          m = document.createElement('meta');
          m.setAttribute('name', 'viewport');
          head.appendChild(m);
        }
        m.setAttribute('content', 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
        return true;
      } catch (e) {
        return false;
      }
    }

    try {
      document.addEventListener('contextmenu', function (e) {
        var t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        e.preventDefault();
      }, true);
    } catch (e) {}

    if (!installLook()) {
      try { document.addEventListener('DOMContentLoaded', installLook, { once: true }); } catch (e) {}
    }
    [80, 300, 900, 2000].forEach(function (ms) { setTimeout(installLook, ms); });


    // تسجيل توكن الإشعارات في حساب المستخدم: users/{uid}/fcmToken
    var FS_BASE = 'https://firestore.googleapis.com/v1/projects/mido-ai-14d08/databases/(default)/documents/users/';

    function whoNow() {
      try {
        var w = window.__midoWho;
        if (w && w.uid) return String(w.uid);
      } catch (e) {}
      return '';
    }

    function saveToken() {
      try {
        var tk = tokenNow();
        var uid = whoNow();
        if (!tk || !uid) return;
        if (window.__wormTokKey === uid + '|' + tk) return;
        if (typeof window.__midoGetToken !== 'function') return;
        window.__midoGetToken().then(function (idt) {
          if (!idt) return;
          try { window.__wormIdt = idt; window.__wormIdtAt = Date.now(); } catch (e) {}
          var url = FS_BASE + encodeURIComponent(uid) + '?updateMask.fieldPaths=fcmToken';
          var call = of || window.fetch;
          return call(url, {
            method: 'PATCH',
            headers: { 'content-type': 'application/json', authorization: 'Bearer ' + idt },
            body: JSON.stringify({ fields: { fcmToken: { stringValue: tk } } })
          }).then(function (r) {
            if (r && r.ok) {
              window.__wormTokKey = uid + '|' + tk;
              try { localStorage.setItem('__worm_uid', uid); } catch (e) {}
            }
          });
        }).catch(function () {});
      } catch (e) {}
    }

    function clearTokenIfGone() {
      try {
        var uid = whoNow();
        if (uid) { try { localStorage.setItem('__worm_uid', uid); } catch (e) {} return; }
        var last = '';
        try { last = localStorage.getItem('__worm_uid') || ''; } catch (e) {}
        var idt = window.__wormIdt || '';
        var at = window.__wormIdtAt || 0;
        if (!last || !idt || (Date.now() - at) > 1800000) return;
        if (window.__wormCleared === last) return;
        window.__wormCleared = last;
        var url = FS_BASE + encodeURIComponent(last) + '?updateMask.fieldPaths=fcmToken';
        var call = of || window.fetch;
        call(url, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + idt },
          body: JSON.stringify({ fields: { fcmToken: { stringValue: '' } } })
        }).then(function () {
          try { localStorage.removeItem('__worm_uid'); } catch (e) {}
        }).catch(function () {});
      } catch (e) {}
    }

    function tokenTick() {
      try { saveToken(); clearTokenIfGone(); } catch (e) {}
    }
    setTimeout(tokenTick, 1200);
    setInterval(tokenTick, 15000);
    try {
      document.addEventListener('visibilitychange', function () { if (!document.hidden) tokenTick(); });
    } catch (e) {}

    // التذكير: نفتح قايمة «تذكيراتي» بتاعة الموقع نفسها (بنكتبها في صندوق الرسالة ونبعت)
    function openReminders() {
      var tries = 0;
      var stop = false;
      var tick = function () {
        if (stop) return;
        tries += 1;
        try {
          var inp = document.getElementById('input');
          var form = inp ? (inp.closest ? inp.closest('form') : null) : null;
          if (inp && form) {
            inp.value = 'تذكيراتي';
            form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
            if (document.querySelector('.agent-panel')) {
              stop = true;
              clearPending();
              return;
            }
          }
        } catch (e) {}
        if (tries > 40) { stop = true; clearPending(); return; }
        setTimeout(tick, 400);
      };
      setTimeout(tick, 400);
    }

    try { window.__wormOpenReminders = openReminders; } catch (e) {}

    // الرد لازم يتكتب في المحادثة قبل ما سكربت الموقع يقرا المحادثات
    try {
      var bootChat = pendingNow();
      if (bootChat) applyReply(bootChat, pendingReplyNow());
    } catch (e) {}

    function tell(text) {
      var full = String(text || '').slice(0, 1400);
      var body = full.slice(0, 220);
      var chat = chatNow();
      try {
        if (window.WormNative && window.WormNative.replyReady3) {
          window.WormNative.replyReady3(body, chat, full);
        } else if (window.WormNative && window.WormNative.replyReady2) {
          window.WormNative.replyReady2(body, chat);
        } else if (window.WormNative && window.WormNative.replyReady) {
          window.WormNative.replyReady(body);
        }
      } catch (e) {}
    }

    function watchStream(res) {
      try {
        var rd = res.body.getReader();
        var dec = new TextDecoder();
        var buf = '', acc = '', fin = '';
        var pump = function () {
          rd.read().then(function (ch) {
            if (ch.done) {
              if (bgNow()) tell(fin || acc);
              return;
            }
            buf += dec.decode(ch.value, { stream: true });
            var nl = buf.indexOf(String.fromCharCode(10));
            while (nl >= 0) {
              var line = buf.slice(0, nl).trim();
              buf = buf.slice(nl + 1);
              if (line.indexOf('data:') === 0) {
                try {
                  var j = JSON.parse(line.slice(5).trim());
                  if (j && j.d) acc += j.d;
                  if (j && j.done) fin = String(j.text || acc);
                } catch (e) {}
              }
              nl = buf.indexOf(String.fromCharCode(10));
            }
            pump();
          }).catch(function () {});
        };
        pump();
      } catch (e) {}
    }

    if (of) {
      window.fetch = function (input, init) {
        var url = '';
        try { url = (typeof input === 'string') ? input : (input && input.url) || ''; } catch (e) {}
        if (url.indexOf(GW) < 0) return of(input, init);
        var target = input;
        var origInit = init;
        if (relay) {
          var h = {};
          try {
            var ih = init && init.headers;
            if (ih) {
              if (typeof ih.forEach === 'function' && !Array.isArray(ih)) ih.forEach(function (v, k) { h[k] = v; });
              else if (Array.isArray(ih)) ih.forEach(function (p) { h[p[0]] = p[1]; });
              else { for (var k in ih) if (Object.prototype.hasOwnProperty.call(ih, k)) h[k] = ih[k]; }
            }
          } catch (e) {}
          h['x-worm-app'] = '1';
          var tk = tokenNow();
          if (tk) h['x-worm-token'] = tk;
          h['x-worm-fg'] = bgNow() ? '0' : '1';
          var cid = chatNow();
          if (cid) h['x-worm-chat'] = cid;
          init = init || {};
          init.headers = h;
          target = relay;
        }
        var p;
        if (relay) {
          p = of(target, init).then(function (res) {
            if (res && res.status >= 500) return of(input, origInit);
            return res;
          }, function () {
            return of(input, origInit);
          });
        } else {
          p = of(target, init);
        }
        try {
          p.then(function (res) {
            try {
              if (!res || !res.clone) return;
              var ct = (res.headers && res.headers.get('content-type')) || '';
              if (ct.indexOf('event-stream') >= 0 && res.body) {
                watchStream(res.clone());
              } else {
                res.clone().text().then(function (txt) {
                  try {
                    var d = JSON.parse(txt);
                    if (d && d.text && bgNow()) tell(d.text);
                  } catch (e) {}
                }).catch(function () {});
              }
            } catch (e) {}
          }).catch(function () {});
        } catch (e) {}
        return p;
      };
    }

    function ready() {
      try { if (window.WormNative && window.WormNative.ready) window.WormNative.ready(); } catch (e) {}
      var pt = '';
      try { if (window.WormNative && window.WormNative.pendingType) pt = String(window.WormNative.pendingType() || ''); } catch (e) {}
      if (pt === 'reminder') {
        openReminders();
        return;
      }
      var pc = pendingNow();
      if (pc) openChat(pc);
    }
    if (document.readyState === 'complete') setTimeout(ready, 120);
    else window.addEventListener('load', function () { setTimeout(ready, 120); });
  } catch (e) {}
})();
