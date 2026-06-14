window.App = window.App || {};

window.App.storage = (function () {
  var KEYS = {
    SCHEDULES: 'sched_schedules',
    DRAFT:     'sched_draft',
    SETTINGS:  'sched_settings',
    MEMO:      'sched_memo',
  };

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  return {
    loadSchedules:  function () { return load(KEYS.SCHEDULES, []); },
    saveSchedules:  function (a) { save(KEYS.SCHEDULES, a); },
    loadDraft:      function () { return load(KEYS.DRAFT, null); },
    saveDraft:      function (d) { save(KEYS.DRAFT, d); },
    clearDraft:     function () { try { localStorage.removeItem(KEYS.DRAFT); } catch(e){} },
    loadSettings:   function () { return load(KEYS.SETTINGS, { keywordMappings: [], theme: 'light', defaultColorIndex: 4, somedayExpireDays: 7, todoVisible: true, somedayVisible: true, memoKeywordColor: false, pastelMode: false }); },
    saveSettings:   function (s) { save(KEYS.SETTINGS, s); },
    loadMemo:       function () { return load(KEYS.MEMO, { items: [] }); },
    saveMemo:       function (m) { save(KEYS.MEMO, m); },
  };
})();
