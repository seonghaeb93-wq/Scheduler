window.App = window.App || {};
window.App.components = window.App.components || {};

window.App.components.DayModal = (function () {
  var du = App.dateUtils;
  var cu = App.colorUtils;

  var _dateStr   = null;
  var _siCleanup = null;
  var _unsub     = null;

  function isRecurringOnDate(s, dateStr) {
    if (!s.isRecurring || !s.recurringUntil) return false;
    if (!s.recurringDays || s.recurringDays.length === 0) return false;
    var recStart = s.recurringFrom || s.startDate;
    if (!(dateStr >= recStart && dateStr <= s.recurringUntil)) return false;
    if (s.recurringDays.length < 7) {
      return s.recurringDays.indexOf(new Date(dateStr + 'T00:00:00').getDay()) !== -1;
    }
    return true;
  }

  function open(dateStr) {
    close();
    _dateStr = dateStr;
    _render();
  }

  function _formatLabel(dateStr) {
    var p   = dateStr.split('-');
    var d   = new Date(+p[0], +p[1] - 1, +p[2]);
    var dow = ['일','월','화','수','목','금','토'][d.getDay()];
    return (+p[1]) + '월 ' + (+p[2]) + '일 (' + dow + ')';
  }

  function _render() {
    var mc = document.getElementById('modal-container');
    if (!mc) return;

    mc.innerHTML =
      '<div class="modal-overlay" id="dm-overlay">' +
        '<div class="modal-sheet" id="dm-sheet">' +
          '<div class="dm-top">' +
            '<div class="modal-handle"></div>' +
            '<div class="dm-header">' +
              '<span class="dm-date-label">' + _formatLabel(_dateStr) + '</span>' +
              '<div class="dm-header-btns">' +
                '<button class="dm-add-btn" id="dm-add-btn" title="일정 추가">+</button>' +
                '<button class="modal-close-btn" id="dm-close-btn">&#10005;</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div id="dm-list"></div>' +
          '<div id="dm-si-wrap"></div>' +
        '</div>' +
      '</div>';

    var overlay = mc.querySelector('#dm-overlay');
    var sheet   = mc.querySelector('#dm-sheet');
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    sheet.addEventListener('click', function (e) { e.stopPropagation(); });
    mc.querySelector('#dm-close-btn').addEventListener('click', close);
    mc.querySelector('#dm-add-btn').addEventListener('click', _toggleSI);

    _renderList();

    _unsub = App.store.subscribe(function () {
      var mc2 = document.getElementById('modal-container');
      if (mc2) { var l = mc2.querySelector('#dm-list'); if (l) _renderList(); }
    });
  }

  function _renderList() {
    var mc     = document.getElementById('modal-container');
    if (!mc) return;
    var listEl = mc.querySelector('#dm-list');
    if (!listEl) return;

    var _dmState = App.store.getState();
    var schedules = _dmState.schedules;
    var _dmDefault = (_dmState.settings && typeof _dmState.settings.defaultColorIndex === 'number')
      ? _dmState.settings.defaultColorIndex : 4;
    var _dmPastel = !!(_dmState.settings && _dmState.settings.pastelMode);
    var matching  = schedules
      .filter(function (s) {
        if (s.listType === 'someday') return false;
        return isRecurringOnDate(s, _dateStr) || du.isScheduleOnDate(s, _dateStr);
      })
      .sort(function (a, b) {
        function rank(s) {
          if (!s.isRecurring) return 0;
          var imp = s.recurringPriority === 'important';
          return imp ? (s.startTime ? 1 : 2) : (s.startTime ? 3 : 4);
        }
        var ra = rank(a), rb = rank(b);
        if (ra !== rb) return ra - rb;
        if (a.startTime && b.startTime) return a.startTime < b.startTime ? -1 : 1;
        if (a.startTime) return -1;
        if (b.startTime) return 1;
        return 0;
      });

    if (matching.length === 0) {
      listEl.innerHTML = '<p class="dm-empty">이 날 등록된 일정이 없습니다</p>';
    } else {
      listEl.innerHTML =
        '<ul class="dm-event-list">' +
        matching.map(function (s) {
          var t = '';
          if (s.startTime) {
            t = du.formatTime12h(s.startTime);
            if (s.endTime) t += '~' + du.formatTime12h(s.endTime);
          }
          var recCls = s.isRecurring
            ? (s.recurringPriority === 'normal' ? ' dm-event-recurring--normal' : ' dm-event-recurring--important')
            : '';
          var titleStyle = (s.isRecurring && s.recurringPriority === 'important')
            ? ' style="color:' + cu.resolveHex(s.colorIndex, _dmDefault, _dmPastel) + '"'
            : '';
          var dotColor = (s.isRecurring && s.recurringPriority !== 'important')
            ? 'var(--text3)'
            : cu.resolveHex(s.colorIndex, _dmDefault, _dmPastel);
          return '<li class="dm-event-item' + recCls + '">' +
            '<span class="dm-event-dot" style="background:' + dotColor + '"></span>' +
            '<div class="dm-event-info">' +
              '<span class="dm-event-title"' + titleStyle + '>' + _esc(s.title) + '</span>' +
              (t ? '<span class="dm-event-time">' + t + '</span>' : '') +
            '</div>' +
            '<div class="dm-event-actions">' +
            (s.memo ? '<button class="dm-event-memo-btn" data-memo-id="' + s.id + '" title="메모 보기">메모</button>' : '') +
            '<button class="dm-event-edit" data-edit="' + s.id + '" title="수정">&#9998;</button>' +
            '<button class="dm-event-del"  data-del="'  + s.id + '" title="삭제">&#128465;</button>' +
          '</div>' +
          '</li>';
        }).join('') +
        '</ul>';

      listEl.querySelectorAll('[data-memo-id]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var id = this.dataset.memoId;
          var schedule = App.store.getState().schedules.filter(function (s) { return s.id === id; })[0];
          if (!schedule || !schedule.memo) return;
          var item = this.closest('.dm-event-item');
          var existing = item.querySelector('.dm-event-memo-box');
          if (existing) {
            existing.remove();
            this.textContent = '메모';
          } else {
            var box = document.createElement('div');
            box.className = 'dm-event-memo-box';
            box.textContent = schedule.memo;
            item.appendChild(box);
            this.textContent = '닫기';
          }
        });
      });

      listEl.querySelectorAll('[data-edit]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var id = this.dataset.edit;
          var schedule = App.store.getState().schedules.filter(function (s) { return s.id === id; })[0];
          if (schedule) {
            close();
            App.components.ScheduleModal.openEdit(schedule);
          }
        });
      });

      listEl.querySelectorAll('[data-del]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          App.store.deleteSchedule(this.dataset.del);
        });
      });
    }
  }

  function _toggleSI() {
    var mc   = document.getElementById('modal-container');
    if (!mc) return;
    var wrap = mc.querySelector('#dm-si-wrap');
    if (!wrap) return;
    var addBtn = mc.querySelector('#dm-add-btn');

    if (_siCleanup) {
      _siCleanup();
      _siCleanup = null;
      wrap.innerHTML = '';
      if (addBtn) { addBtn.classList.remove('dm-add-btn--open'); addBtn.textContent = '+'; }
      return;
    }

    wrap.innerHTML = '<div id="dm-si"></div>';
    _siCleanup = App.components.ScheduleInput.init('dm-si', {
      showToggle:      false,
      showDraftBanner: false,
      initialDate:     _dateStr,
      onRegister:      function () {
        _siCleanup = null;
        wrap.innerHTML = '';
        var mc2 = document.getElementById('modal-container');
        if (mc2) {
          var btn = mc2.querySelector('#dm-add-btn');
          if (btn) { btn.classList.remove('dm-add-btn--open'); btn.textContent = '+'; }
        }
      },
    });

    if (addBtn) { addBtn.classList.add('dm-add-btn--open'); addBtn.textContent = '−'; }
  }

  function close() {
    if (_siCleanup) { _siCleanup(); _siCleanup = null; }
    if (_unsub)     { _unsub();     _unsub     = null; }
    var mc = document.getElementById('modal-container');
    if (mc) mc.innerHTML = '';
    _dateStr = null;
  }

  function _esc(str) {
    return (str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  return { open: open, close: close };
})();
