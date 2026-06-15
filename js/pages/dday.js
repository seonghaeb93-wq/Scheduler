window.App = window.App || {};
window.App.pages = window.App.pages || {};

window.App.pages.Dday = (function () {
  var du = App.dateUtils;
  var cu = App.colorUtils;

  var FILTER_KEY = 'dday_filter';
  var unsub = null;

  /* ── filter state ── */
  var filter = loadFilter();

  function loadFilter() {
    try {
      var raw = localStorage.getItem(FILTER_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { mode: 'quick', quickMonths: 1, customStart: '', customEnd: '' };
  }

  function saveFilter(f) {
    try { localStorage.setItem(FILTER_KEY, JSON.stringify(f)); } catch (e) {}
  }

  /* ── helpers ── */
  function addMonths(dateStr, months) {
    var p = dateStr.split('-');
    var d = new Date(+p[0], +p[1] - 1 + months, +p[2]);
    return du.toDateString(d);
  }

  function getRange() {
    var today = du.todayString();
    if (filter.mode === 'quick') {
      return { start: today, end: addMonths(today, filter.quickMonths || 1) };
    }
    return {
      start: filter.customStart || today,
      end:   filter.customEnd   || addMonths(today, 1),
    };
  }

  function calcDday(startDate, todayStr) {
    var diff = Math.round(
      (new Date(startDate + 'T00:00:00') - new Date(todayStr + 'T00:00:00')) / 86400000
    );
    if (diff === 0) return 'D-Day';
    return diff > 0 ? 'D-' + diff : 'D+' + Math.abs(diff);
  }

  function isValidDate(str) {
    if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
    var p = str.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.getFullYear() === +p[0] && d.getMonth() === +p[1] - 1 && d.getDate() === +p[2];
  }

  function formatDateInput(el) {
    var raw = el.value.replace(/[^0-9]/g, '').slice(0, 8);
    var out = '';
    for (var i = 0; i < raw.length; i++) {
      if (i === 4 || i === 6) out += '-';
      out += raw[i];
    }
    el.value = out;
  }

  function escHtml(str) {
    return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ── mount / unmount ── */
  function mount(container) {
    filter = loadFilter();
    render(container);
    unsub = App.store.subscribe(function () { renderList(container); });
  }

  function unmount() {
    if (unsub) { unsub(); unsub = null; }
  }

  /* ── full render (called once on mount, and on quick-button clicks) ── */
  function render(container) {
    var isQuick = filter.mode === 'quick';

    container.innerHTML =
      '<div class="page">' +
        '<p class="page-title">D-day</p>' +
        '<div class="dday-filter card">' +

          /* 간단 설정 */
          '<div class="dday-filter-quick' + (!isQuick ? ' dday-section--off' : '') + '">' +
            [1, 2, 3].map(function (m) {
              var active = isQuick && filter.quickMonths === m ? ' date-mode-btn--active' : '';
              return '<button class="date-mode-btn' + active + '" data-months="' + m + '">' + m + '개월</button>';
            }).join('') +
          '</div>' +

          '<div class="dday-filter-sep"></div>' +

          /* 사용자 설정 */
          '<div class="dday-filter-custom' + (isQuick ? ' dday-section--off' : '') + '">' +
            '<input type="text" class="form-input" id="dday-cs" ' +
              'placeholder="YYYY-MM-DD" maxlength="10" ' +
              'value="' + (filter.customStart || '') + '" autocomplete="off">' +
            '<span class="date-sep">~</span>' +
            '<input type="text" class="form-input" id="dday-ce" ' +
              'placeholder="YYYY-MM-DD" maxlength="10" ' +
              'value="' + (filter.customEnd || '') + '" autocomplete="off">' +
          '</div>' +

        '</div>' +
        '<div id="dday-list"></div>' +
      '</div>';

    attachListeners(container);
    renderList(container);
  }

  /* ── list-only render (called on store change & date blur) ── */
  function renderList(container) {
    var listEl = container.querySelector('#dday-list');
    if (!listEl) return;

    var state   = App.store.getState();
    var settings = state.settings || {};
    var today   = du.todayString();
    var defaultColorIndex = typeof settings.defaultColorIndex === 'number' ? settings.defaultColorIndex : 4;
    var isPastelMode = !!(settings.pastelMode);
    var range   = getRange();

    var items = state.schedules.filter(function (s) {
      if (s.listType && s.listType !== 'todo') return false;
      if (s.isRecurring) return false;
      if (s.todoCompleted) return false;
      // 진행 중인 기간 일정 (시작됐지만 아직 안 끝남)
      if (s.endDate && s.startDate < today && s.endDate >= today) return true;
      return s.startDate >= range.start && s.startDate <= range.end;
    }).sort(function (a, b) {
      var aTarget = (a.endDate && a.startDate < today && a.endDate >= today) ? a.endDate : a.startDate;
      var bTarget = (b.endDate && b.startDate < today && b.endDate >= today) ? b.endDate : b.startDate;
      if (aTarget !== bTarget) return aTarget < bTarget ? -1 : 1;
      if (a.startTime && b.startTime) return a.startTime < b.startTime ? -1 : 1;
      if (a.startTime) return -1;
      if (b.startTime) return 1;
      return 0;
    });

    if (items.length === 0) {
      listEl.innerHTML = '<div class="dday-empty">해당 기간에 일정이 없습니다</div>';
      return;
    }

    listEl.innerHTML =
      '<div class="dday-list-wrap card">' +
      items.map(function (s) {
        var colorHex = cu.resolveHex(s.colorIndex, defaultColorIndex, isPastelMode);
        var isInProgress = !!(s.endDate && s.startDate < today && s.endDate >= today);
        var targetDate = isInProgress ? s.endDate : s.startDate;
        var dday = calcDday(targetDate, today);
        var dateStr = isInProgress
          ? '~ ' + s.endDate.replace(/-/g, ':')
          : (s.startDate !== s.endDate ? s.startDate + ' ~ ' + s.endDate : s.startDate);
        var timeStr = '';
        if (s.startTime) {
          timeStr = '  ' + du.formatTime12h(s.startTime);
          if (s.endTime) timeStr += '~' + du.formatTime12h(s.endTime);
        }
        var isToday = dday === 'D-Day';
        return '<div class="dday-item" data-id="' + s.id + '">' +
          '<span class="dday-item__dot" style="background:' + colorHex + '"></span>' +
          '<div class="dday-item__info">' +
            '<span class="dday-item__title">' + escHtml(s.title) + '</span>' +
            '<span class="dday-item__meta">' + escHtml(dateStr) + escHtml(timeStr) + '</span>' +
          '</div>' +
          '<div class="dday-item__right">' +
            '<span class="dday-item__badge' + (isToday ? ' dday-item__badge--today' : '') + '">' + dday + '</span>' +
            '<div class="dday-item__actions">' +
              '<button class="daily-item__done" data-done="' + s.id + '" title="완료">&#10003;</button>' +
              '<button class="daily-item__edit" data-edit="' + s.id + '" title="수정">&#9998;</button>' +
              '<button class="daily-item__del"  data-del="'  + s.id + '" title="삭제">&#128465;</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('') +
      '</div>';

    listEl.querySelectorAll('.daily-item__done').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        App.store.completeTodo(this.dataset.done);
      });
    });

    listEl.querySelectorAll('[data-edit]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = this.dataset.edit;
        var schedule = App.store.getState().schedules.filter(function (s) { return s.id === id; })[0];
        if (schedule) App.components.ScheduleModal.openEdit(schedule);
      });
    });

    listEl.querySelectorAll('[data-del]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        App.store.deleteSchedule(this.dataset.del);
      });
    });
  }

  /* ── listeners ── */
  function attachListeners(container) {

    /* 간단 설정 버튼 */
    container.querySelectorAll('[data-months]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filter.mode = 'quick';
        filter.quickMonths = parseInt(this.dataset.months, 10);
        saveFilter(filter);
        render(container);
      });
    });

    /* 사용자 설정 입력 */
    var csEl = container.querySelector('#dday-cs');
    var ceEl = container.querySelector('#dday-ce');

    function activateCustom() {
      if (filter.mode === 'custom') return;
      filter.mode = 'custom';
      var today = du.todayString();
      if (!filter.customStart) { filter.customStart = today; }
      if (!filter.customEnd)   { filter.customEnd = addMonths(today, 1); }
      saveFilter(filter);

      /* 포커스를 잃지 않도록 DOM 클래스만 업데이트 */
      var quickDiv  = container.querySelector('.dday-filter-quick');
      var customDiv = container.querySelector('.dday-filter-custom');
      if (quickDiv)  quickDiv.classList.add('dday-section--off');
      if (customDiv) customDiv.classList.remove('dday-section--off');
      container.querySelectorAll('[data-months]').forEach(function (b) {
        b.classList.remove('date-mode-btn--active');
      });
      if (csEl && !csEl.value) csEl.value = filter.customStart;
      if (ceEl && !ceEl.value) ceEl.value = filter.customEnd;
      renderList(container);
    }

    if (csEl) {
      csEl.addEventListener('focus', activateCustom);
      csEl.addEventListener('input', function () { formatDateInput(this); });
      csEl.addEventListener('blur', function () {
        var val = this.value;
        if (isValidDate(val)) {
          filter.customStart = val;
          saveFilter(filter);
          renderList(container);
        } else if (val) {
          this.value = filter.customStart || '';
        }
      });
    }

    if (ceEl) {
      ceEl.addEventListener('focus', activateCustom);
      ceEl.addEventListener('input', function () { formatDateInput(this); });
      ceEl.addEventListener('blur', function () {
        var val = this.value;
        if (isValidDate(val)) {
          filter.customEnd = val;
          saveFilter(filter);
          renderList(container);
        } else if (val) {
          this.value = filter.customEnd || '';
        }
      });
    }
  }

  return { mount: mount, unmount: unmount };
})();
