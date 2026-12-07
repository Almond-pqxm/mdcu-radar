/* ============================================================================
 * MDCU & POSN Study Radar — Resilient Local + GitHub Contents API Sync Layer
 * - Dual local persistence: IndexedDB + localStorage mirror + storage.persist()
 * - Private GitHub Repo Contents API with SHA optimistic lock & 409 delta merge
 * ============================================================================ */
(function (root) {
  'use strict';

  var LS_STATE_KEY = 'mdcu_radar_state_v1';
  var LS_QUEUE_KEY = 'mdcu_radar_pending_queue_v1';
  var LS_SHA_KEY = 'mdcu_radar_remote_sha_v1';
  var LS_CFG_KEY = 'mdcu_radar_gh_config_v1';

  var IDB_NAME = 'mdcu_radar_db';
  var IDB_STORE = 'kv';

  var pushTimer = null;
  var syncInFlight = false;
  var lastAutoPullTs = 0;
  var statusCallback = null;

  /* --------------------------------------------------------------------------
   * 1. UTF-8 SAFE BASE64 HELPERS (Preserves Thai text 100% across GitHub API)
   * -------------------------------------------------------------------------- */
  function utf8ToBase64(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    var chunkSize = 0x8000;
    for (var i = 0; i < bytes.length; i += chunkSize) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    var clean = String(b64).replace(/\s+/g, '');
    var bin = atob(clean);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  }

  /* --------------------------------------------------------------------------
   * 2. INDEXEDDB + LOCALSTORAGE DUAL PERSISTENCE (Defeats iPad 7-Day ITP)
   * -------------------------------------------------------------------------- */
  function openIdb() {
    return new Promise(function (resolve) {
      if (typeof indexedDB === 'undefined') return resolve(null);
      try {
        var req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = function (e) {
          var db = e.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = function (e) { resolve(e.target.result); };
        req.onerror = function () { resolve(null); };
      } catch (err) {
        resolve(null);
      }
    });
  }

  function idbGet(key) {
    return openIdb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(IDB_STORE, 'readonly');
          var req = tx.objectStore(IDB_STORE).get(key);
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { resolve(null); };
        } catch (e) {
          resolve(null);
        }
      });
    });
  }

  function idbSet(key, val) {
    return openIdb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(val, key);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (e) {
          resolve(false);
        }
      });
    });
  }

  function requestPersistentStorage() {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(function () {});
    }
  }

  /* --------------------------------------------------------------------------
   * 3. CONFIG, QUEUE & LOCAL STATE READ/WRITE
   * -------------------------------------------------------------------------- */
  function loadConfig() {
    try {
      var raw = localStorage.getItem(LS_CFG_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      owner: 'Almond-pqxm',
      repo: 'mdcu-private-state',
      path: 'mdcu_state.json',
      token: '',
      deviceLabel: 'iPad / Browser'
    };
  }

  function saveConfig(cfg) {
    var clean = {
      owner: String(cfg.owner || '').trim(),
      repo: String(cfg.repo || 'mdcu-private-state').trim(),
      path: String(cfg.path || 'mdcu_state.json').trim().replace(/^\/+/, ''),
      token: String(cfg.token || '').trim(),
      deviceLabel: String(cfg.deviceLabel || 'iPad / Browser').trim()
    };
    try {
      localStorage.setItem(LS_CFG_KEY, JSON.stringify(clean));
    } catch (e) {}
    idbSet(LS_CFG_KEY, clean);
    return clean;
  }

  function isCloudConfigured(cfg) {
    var c = cfg || loadConfig();
    return Boolean(c.owner && c.repo && c.path && c.token);
  }

  function getPendingQueue() {
    try {
      var raw = localStorage.getItem(LS_QUEUE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return [];
  }

  function setPendingQueue(q) {
    try {
      localStorage.setItem(LS_QUEUE_KEY, JSON.stringify(q || []));
    } catch (e) {}
    idbSet(LS_QUEUE_KEY, q || []);
  }

  function enqueueAction(action) {
    var q = getPendingQueue();
    action.ts = new Date().toISOString();
    q.push(action);
    // Cap queue to most recent 300 actions
    if (q.length > 300) q = q.slice(q.length - 300);
    setPendingQueue(q);
  }

  function getRemoteSha() {
    try {
      return localStorage.getItem(LS_SHA_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function setRemoteSha(sha) {
    try {
      if (sha) localStorage.setItem(LS_SHA_KEY, sha);
      else localStorage.removeItem(LS_SHA_KEY);
    } catch (e) {}
    idbSet(LS_SHA_KEY, sha || '');
  }

  function loadInitialState() {
    requestPersistentStorage();
    var localCopy = null;
    try {
      var raw = localStorage.getItem(LS_STATE_KEY);
      if (raw) localCopy = JSON.parse(raw);
    } catch (e) {}

    return idbGet(LS_STATE_KEY).then(function (idbCopy) {
      if (idbCopy && localCopy) {
        var r1 = (idbCopy.meta && idbCopy.meta.revision) || 0;
        var r2 = (localCopy.meta && localCopy.meta.revision) || 0;
        return r1 >= r2 ? idbCopy : localCopy;
      }
      if (idbCopy) return idbCopy;
      if (localCopy) return localCopy;
      return JSON.parse(JSON.stringify(root.MDCU_SEED));
    });
  }

  function saveLocalState(state) {
    var cfg = loadConfig();
    state.meta = state.meta || {};
    state.meta.updatedAt = new Date().toISOString();
    state.meta.deviceLabel = cfg.deviceLabel || 'Local Browser';
    state.meta.revision = (Number(state.meta.revision) || 1) + 1;

    try {
      localStorage.setItem(LS_STATE_KEY, JSON.stringify(state));
    } catch (e) {}
    idbSet(LS_STATE_KEY, state);
  }

  /* --------------------------------------------------------------------------
   * 4. GITHUB PRIVATE REPO CONTENTS API (SHA LOCK + 409 DELTA MERGE)
   * -------------------------------------------------------------------------- */
  function notifyStatus(kind, message) {
    if (typeof statusCallback === 'function') {
      statusCallback({ kind: kind, message: message, pendingCount: getPendingQueue().length });
    }
  }

  function buildApiUrl(cfg, bustCache) {
    var base = 'https://api.github.com/repos/' +
      encodeURIComponent(cfg.owner) + '/' +
      encodeURIComponent(cfg.repo) + '/contents/' +
      cfg.path.split('/').map(encodeURIComponent).join('/');
    if (bustCache) {
      base += '?_t=' + Date.now();
    }
    return base;
  }

  function buildHeaders(cfg) {
    return {
      'Accept': 'application/vnd.github+json',
      'Authorization': 'Bearer ' + cfg.token,
      'X-GitHub-Api-Version': '2022-11-28'
    };
  }

  function fetchRemoteFile(cfg) {
    return fetch(buildApiUrl(cfg, true), {
      method: 'GET',
      headers: buildHeaders(cfg),
      cache: 'no-store'
    }).then(function (res) {
      if (res.status === 404) {
        return { exists: false, sha: '', state: null };
      }
      if (!res.ok) {
        return res.text().then(function (txt) {
          throw new Error('GitHub GET ' + res.status + ': ' + txt.slice(0, 140));
        });
      }
      return res.json().then(function (data) {
        var jsonStr = base64ToUtf8(data.content || '');
        return {
          exists: true,
          sha: data.sha || '',
          state: JSON.parse(jsonStr)
        };
      });
    });
  }

  function putRemoteFile(cfg, stateObj, sha, commitMsg) {
    var payload = {
      message: commitMsg || ('Sync from ' + (cfg.deviceLabel || 'MDCU Radar')),
      content: utf8ToBase64(JSON.stringify(stateObj, null, 2))
    };
    if (sha) payload.sha = sha;

    var headers = buildHeaders(cfg);
    headers['Content-Type'] = 'application/json';

    return fetch(buildApiUrl(cfg, false), {
      method: 'PUT',
      headers: headers,
      body: JSON.stringify(payload)
    }).then(function (res) {
      if (res.status === 409 || res.status === 422) {
        var conflictErr = new Error('SHA_CONFLICT');
        conflictErr.isConflict = true;
        throw conflictErr;
      }
      if (!res.ok) {
        return res.text().then(function (txt) {
          throw new Error('GitHub PUT ' + res.status + ': ' + txt.slice(0, 140));
        });
      }
      return res.json();
    });
  }

  function formatTimeShort() {
    var d = new Date();
    var hh = ('0' + d.getHours()).slice(-2);
    var mm = ('0' + d.getMinutes()).slice(-2);
    return hh + ':' + mm;
  }

  function pullFromCloud(currentState, onStateMerged) {
    var cfg = loadConfig();
    if (!isCloudConfigured(cfg)) {
      notifyStatus('local', 'โหมดเครื่องนี้ (ตั้งค่า Cloud)');
      return Promise.resolve({ ok: false, reason: 'NOT_CONFIGURED' });
    }
    if (syncInFlight) return Promise.resolve({ ok: false, reason: 'BUSY' });

    syncInFlight = true;
    notifyStatus('pending', 'กำลังดึงข้อมูลจาก GitHub...');

    return fetchRemoteFile(cfg)
      .then(function (remote) {
        if (!remote.exists) {
          // Remote repo does not have mdcu_state.json yet -> initialize it with current local state!
          return putRemoteFile(cfg, currentState, '', 'Initialize mdcu_state.json from MDCU Radar')
            .then(function (putRes) {
              var newSha = (putRes && putRes.content && putRes.content.sha) || '';
              setRemoteSha(newSha);
              setPendingQueue([]);
              syncInFlight = false;
              notifyStatus('ok', 'สร้างไฟล์ Cloud สำเร็จ ' + formatTimeShort());
              return { ok: true, initialized: true, state: currentState };
            });
        }

        setRemoteSha(remote.sha);
        var pending = getPendingQueue();
        var finalState = remote.state;

        if (pending.length > 0 && root.MDCUEngine) {
          var merged = root.MDCUEngine.mergeRemoteWithPendingQueue(remote.state, pending);
          finalState = merged.state;
        }

        try {
          localStorage.setItem(LS_STATE_KEY, JSON.stringify(finalState));
        } catch (e) {}
        idbSet(LS_STATE_KEY, finalState);

        if (typeof onStateMerged === 'function') {
          onStateMerged(finalState);
        }

        syncInFlight = false;
        if (pending.length > 0) {
          notifyStatus('pending', 'รวมข้อมูลออฟไลน์แล้ว กำลังส่งกลับ...');
          return pushToCloud(finalState, onStateMerged);
        }

        notifyStatus('ok', 'ซิงก์ล่าสุด ' + formatTimeShort());
        return { ok: true, state: finalState };
      })
      .catch(function (err) {
        syncInFlight = false;
        notifyStatus('err', 'ดึงข้อมูลไม่สำเร็จ (ออฟไลน์)');
        return { ok: false, error: err.message };
      });
  }

  function pushToCloud(currentState, onStateMerged) {
    var cfg = loadConfig();
    if (!isCloudConfigured(cfg)) {
      notifyStatus('local', 'เซฟลงเครื่องแล้ว (ยังไม่ต่อ Cloud)');
      return Promise.resolve({ ok: false, reason: 'NOT_CONFIGURED' });
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      notifyStatus('pending', 'ออฟไลน์ — จำคิวไว้ซิงก์อัตโนมัติ (' + getPendingQueue().length + ')');
      return Promise.resolve({ ok: false, reason: 'OFFLINE' });
    }
    if (syncInFlight) return Promise.resolve({ ok: false, reason: 'BUSY' });

    syncInFlight = true;
    notifyStatus('pending', 'กำลังซิงก์ขึ้น GitHub...');

    var knownSha = getRemoteSha();
    var ensureShaPromise = knownSha
      ? Promise.resolve(knownSha)
      : fetchRemoteFile(cfg).then(function (r) {
          if (r.exists && r.sha) setRemoteSha(r.sha);
          return r.exists ? r.sha : '';
        });

    return ensureShaPromise
      .then(function (shaToUse) {
        return putRemoteFile(cfg, currentState, shaToUse, 'Update state from ' + (cfg.deviceLabel || 'MDCU Radar'));
      })
      .then(function (putRes) {
        var newSha = (putRes && putRes.content && putRes.content.sha) || '';
        setRemoteSha(newSha);
        setPendingQueue([]);
        syncInFlight = false;
        notifyStatus('ok', 'ซิงก์สำเร็จ ' + formatTimeShort());
        return { ok: true };
      })
      .catch(function (err) {
        if (err && err.isConflict) {
          // 409 Optimistic Lock Recovery: pull latest remote, replay pending delta queue, push once!
          return fetchRemoteFile(cfg).then(function (freshRemote) {
            setRemoteSha(freshRemote.sha);
            var pending = getPendingQueue();
            var mergedState = (freshRemote.exists && root.MDCUEngine)
              ? root.MDCUEngine.mergeRemoteWithPendingQueue(freshRemote.state, pending).state
              : currentState;

            return putRemoteFile(cfg, mergedState, freshRemote.sha, 'Auto-merged 409 conflict (' + pending.length + ' actions)')
              .then(function (retryRes) {
                var retrySha = (retryRes && retryRes.content && retryRes.content.sha) || '';
                setRemoteSha(retrySha);
                setPendingQueue([]);
                try {
                  localStorage.setItem(LS_STATE_KEY, JSON.stringify(mergedState));
                } catch (e) {}
                idbSet(LS_STATE_KEY, mergedState);
                if (typeof onStateMerged === 'function') onStateMerged(mergedState);
                syncInFlight = false;
                notifyStatus('ok', 'ผสานข้อมูล 2 เครื่องสำเร็จ ' + formatTimeShort());
                return { ok: true, mergedConflict: true };
              });
          }).catch(function (retryErr) {
            syncInFlight = false;
            notifyStatus('err', 'ซิงก์ชนกัน รอซิงก์ใหม่');
            return { ok: false, error: retryErr.message };
          });
        }

        syncInFlight = false;
        notifyStatus('pending', 'รอซิงก์เมื่อต่อเน็ต (' + getPendingQueue().length + ')');
        return { ok: false, error: err ? err.message : 'UNKNOWN' };
      });
  }

  function schedulePush(currentState, onStateMerged) {
    if (!isCloudConfigured()) {
      notifyStatus('local', 'เซฟในเครื่องแล้ว');
      return;
    }
    notifyStatus('pending', 'เตรียมซิงก์...');
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      pushToCloud(currentState, onStateMerged);
    }, 1100);
  }

  function bindLifecycleListeners(getStateFn, onStateMerged) {
    if (typeof window === 'undefined') return;
    window.addEventListener('online', function () {
      if (isCloudConfigured() && getPendingQueue().length > 0) {
        pushToCloud(getStateFn(), onStateMerged);
      }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && isCloudConfigured()) {
        var now = Date.now();
        if (now - lastAutoPullTs > 15000) {
          lastAutoPullTs = now;
          pullFromCloud(getStateFn(), onStateMerged);
        }
      }
    });
  }

  root.MDCUSync = {
    onStatusChange: function (cb) { statusCallback = cb; },
    loadConfig: loadConfig,
    saveConfig: saveConfig,
    isCloudConfigured: isCloudConfigured,
    loadInitialState: loadInitialState,
    saveLocalState: saveLocalState,
    enqueueAction: enqueueAction,
    getPendingQueue: getPendingQueue,
    setPendingQueue: setPendingQueue,
    setRemoteSha: setRemoteSha,
    pullFromCloud: pullFromCloud,
    pushToCloud: pushToCloud,
    schedulePush: schedulePush,
    bindLifecycleListeners: bindLifecycleListeners
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
