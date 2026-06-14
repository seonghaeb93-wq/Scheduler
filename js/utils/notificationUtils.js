window.App = window.App || {};

window.App.notificationUtils = (function () {
  var notified = {};
  var NOTIFY_BEFORE_MIN = 10;
  var LS_KEY = 'notif_always';
  var SS_KEY = 'notif_session';

  function _doRequest() {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(function () {});
    }
  }

  function _showDialog() {
    if (document.getElementById('notif-perm-dialog')) return;

    var box = document.createElement('div');
    box.id = 'notif-perm-dialog';
    box.style.cssText =
      'position:fixed;top:24px;left:50%;transform:translateX(-50%);' +
      'background:var(--surface);border:1px solid var(--border);border-radius:14px;' +
      'padding:16px 20px;box-shadow:0 4px 20px rgba(0,0,0,.18);' +
      'z-index:9999;max-width:320px;width:calc(100% - 48px);' +
      'display:flex;flex-direction:column;gap:10px;';

    box.innerHTML =
      '<div style="font-size:.9rem;font-weight:600;color:var(--text1)">&#128276; 알림 허용</div>' +
      '<div style="font-size:.8rem;color:var(--text2);line-height:1.5">' +
        '일정 시작 10분 전에 알림을 보내드립니다.' +
      '</div>' +
      '<div style="display:flex;gap:8px">' +
        '<button id="notif-always-btn" style="flex:1;padding:8px 0;border:none;border-radius:8px;' +
          'background:var(--accent);color:#fff;font-size:.85rem;cursor:pointer">항상 허용</button>' +
        '<button id="notif-once-btn" style="flex:1;padding:8px 0;border:1px solid var(--border);' +
          'border-radius:8px;background:var(--surface2);color:var(--text1);font-size:.85rem;cursor:pointer">이번만 허용</button>' +
      '</div>';

    document.body.appendChild(box);

    document.getElementById('notif-always-btn').addEventListener('click', function () {
      try { localStorage.setItem(LS_KEY, '1'); } catch (e) {}
      try { sessionStorage.setItem(SS_KEY, '1'); } catch (e) {}
      _doRequest();
      box.remove();
    });

    document.getElementById('notif-once-btn').addEventListener('click', function () {
      try { sessionStorage.setItem(SS_KEY, '1'); } catch (e) {}
      _doRequest();
      box.remove();
    });
  }

  function requestPermission() {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'granted') return;
    if (Notification.permission === 'denied') return;

    var always = false;
    var session = false;
    try { always  = !!localStorage.getItem(LS_KEY); }   catch (e) {}
    try { session = !!sessionStorage.getItem(SS_KEY); } catch (e) {}

    if (always || session) {
      _doRequest();
    } else {
      _showDialog();
    }
  }

  function send(title, body) {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body: body });
    } else {
      window.dispatchEvent(new CustomEvent('app-notify', { detail: { title: title, body: body } }));
    }
  }

  function checkAndNotify(schedules) {
    var now = new Date();
    var todayStr = App.dateUtils.toDateString(now);

    for (var i = 0; i < schedules.length; i++) {
      var s = schedules[i];
      if (!s.startTime) continue;
      if (s.startDate !== todayStr) continue;

      var key = s.id + '_' + s.startDate;
      if (notified[key]) continue;

      var parts = s.startTime.split(':');
      var h  = parseInt(parts[0], 10);
      var mn = parseInt(parts[1], 10);
      var schedTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, mn, 0, 0);

      var diffMin = (schedTime - now) / 60000;

      if (diffMin > 0 && diffMin <= NOTIFY_BEFORE_MIN) {
        notified[key] = true;
        var remaining = Math.ceil(diffMin);
        send(
          '일정 알림: ' + s.title,
          remaining + '분 후 시작합니다. (' + s.startTime + ')'
        );
      }
    }
  }

  return {
    requestPermission: requestPermission,
    checkAndNotify: checkAndNotify,
  };
})();
