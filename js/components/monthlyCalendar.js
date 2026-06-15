window.App = window.App || {};
window.App.components = window.App.components || {};

window.App.components.MonthlyCalendar = (function () {
  var du = App.dateUtils;
  var cu = App.colorUtils;

  function escHtml(str) {
    return (str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function daysBetween(a, b) {
    return Math.round(
      (new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000
    );
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function expandRecurring(schedules, rangeStart, rangeEnd) {
    var out = [];
    schedules.forEach(function (s) {
      if (!s.isRecurring || !s.recurringUntil) { out.push(s); return; }
      if (s.recurringDays && s.recurringDays.length === 0) return;
      var recStart = s.recurringFrom || s.startDate;
      var from = recStart > rangeStart ? recStart : rangeStart;
      var to   = s.recurringUntil < rangeEnd ? s.recurringUntil : rangeEnd;
      if (from > to) return;
      var daysFilter = (s.recurringDays && s.recurringDays.length < 7) ? s.recurringDays : null;
      var d = new Date(from + 'T00:00:00');
      var endD = new Date(to + 'T00:00:00');
      var spanStart = null, spanEnd = null;
      while (d <= endD) {
        var isMatch = !daysFilter || daysFilter.indexOf(d.getDay()) !== -1;
        var ds = du.toDateString(d);
        if (isMatch) {
          if (spanStart === null) spanStart = ds;
          spanEnd = ds;
        } else {
          if (spanStart !== null) {
            out.push(Object.assign({}, s, { startDate: spanStart, endDate: spanEnd }));
            spanStart = null; spanEnd = null;
          }
        }
        d.setDate(d.getDate() + 1);
      }
      if (spanStart !== null) out.push(Object.assign({}, s, { startDate: spanStart, endDate: spanEnd }));
    });
    return out;
  }

  function assignTracks(spans, weekStart) {
    var trackEnds = [];
    return spans.map(function (s) {
      var cs = clamp(daysBetween(weekStart, s.startDate), 0, 6);
      var ce = clamp(daysBetween(weekStart, s.endDate),   0, 6);
      var t  = 0;
      while (trackEnds[t] !== undefined && trackEnds[t] >= cs) t++;
      trackEnds[t] = ce;
      return t;
    });
  }

  function renderWeek(weekDays, schedules, month, todayStr, onDateClick, defaultColorIndex, isPastel) {
    var weekStart = du.toDateString(weekDays[0]);
    var weekEnd   = du.toDateString(weekDays[6]);

    var singleMap  = {};
    var multiSpans = [];

    weekDays.forEach(function (d) { singleMap[du.toDateString(d)] = []; });

    schedules.forEach(function (s) {
      if (s.startDate === s.endDate) {
        if (singleMap[s.startDate]) singleMap[s.startDate].push(s);
      } else if (s.startDate <= weekEnd && s.endDate >= weekStart) {
        multiSpans.push(s);
      }
    });

    Object.keys(singleMap).forEach(function (ds) {
      singleMap[ds].sort(function (a, b) {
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
    });

    multiSpans.sort(function (a, b) {
      var aRec = a.isRecurring ? 1 : 0;
      var bRec = b.isRecurring ? 1 : 0;
      if (aRec !== bRec) return aRec - bRec;
      if (a.endDate !== b.endDate) return a.endDate > b.endDate ? -1 : 1;
      return 0;
    });

    var tracks = assignTracks(multiSpans, weekStart);

    // --- 1) Date number headers ---
    var headersHtml = weekDays.map(function (d) {
      var dateStr     = du.toDateString(d);
      var isThisMonth = d.getMonth() === month;
      var isToday     = dateStr === todayStr;
      var colIdx      = d.getDay(); // 0=일, 1=월, ..., 6=토 (일요일 시작)

      var cls = 'monthly-cell-hdr';
      if (!isThisMonth) cls += ' monthly-cell--other-month';
      if (isToday)      cls += ' monthly-cell--today';
      if (colIdx === 6) cls += ' monthly-cell--sat';
      if (colIdx === 0) cls += ' monthly-cell--sun';

      var holiday = (App.holidayUtils && isThisMonth) ? App.holidayUtils.getHoliday(dateStr) : null;
      if (holiday) cls += ' monthly-cell--holiday';

      var lunar = App.lunarUtils.getLunarDate(dateStr);
      var lunarHtml = lunar
        ? '<span class="cell-lunar">' + (lunar.isLeap ? '윤' : '') + lunar.month + '.' + lunar.day + '</span>'
        : '';
      var holidayHtml = holiday ? '<span class="cell-holiday">' + escHtml(holiday) + '</span>' : '';
      return '<div class="' + cls + '" data-date="' + dateStr + '">' +
        '<span class="monthly-cell-num">' + d.getDate() + lunarHtml + '</span>' +
        holidayHtml +
      '</div>';
    }).join('');

    // --- 2) Multi-day span bars ---
    var barsHtml = multiSpans.map(function (s, i) {
      var cs      = clamp(daysBetween(weekStart, s.startDate), 0, 6);
      var ce      = clamp(daysBetween(weekStart, s.endDate),   0, 6);
      var isStart = s.startDate >= weekStart;
      var isEnd   = s.endDate   <= weekEnd;
      var track   = tracks[i];

      var shapeClass = isStart && isEnd ? 'mc-span-full'
                     : isStart          ? 'mc-span-start'
                     : isEnd            ? 'mc-span-end'
                     :                    'mc-span-mid';

      var isRec = !!s.isRecurring;
      var bgColor = isRec ? 'var(--bg)' : cu.resolveHex(s.colorIndex, defaultColorIndex, isPastel);
      var recSpanCls = isRec
        ? (s.recurringPriority === 'important' ? ' mc-span-bar--rec-important' : ' mc-span-bar--rec-normal')
        : '';
      var titleColorAttr = (isRec && s.recurringPriority === 'important')
        ? ' style="color:' + cu.resolveHex(s.colorIndex, defaultColorIndex, isPastel) + '"'
        : '';

      var style = 'grid-column:' + (cs + 1) + '/' + (ce + 2) +
                  ';grid-row:'   + (track + 1) +
                  ';background:' + bgColor;

      return '<div class="mc-span-bar ' + shapeClass + recSpanCls + '" style="' + style + '" data-date="' + s.startDate + '">' +
        (isStart ? '<span class="mc-span-title"' + titleColorAttr + '>' + escHtml(s.title) + '</span>' : '') +
      '</div>';
    }).join('');

    // --- 3) Single-day events per column ---
    var singlesHtml = weekDays.map(function (d) {
      var dateStr     = du.toDateString(d);
      var isThisMonth = d.getMonth() === month;
      var events      = singleMap[dateStr] || [];

      var otherCls = !isThisMonth ? ' monthly-cell--other-month' : '';
      var attr = ' data-date="' + dateStr + '"';
      if (!events.length) return '<div class="monthly-singles-cell' + otherCls + '"' + attr + '></div>';

      return '<div class="monthly-singles-cell' + otherCls + '"' + attr + '>' +
        '<div class="mc-events">' +
          events.map(function (s) {
            var recCls = s.isRecurring
              ? (s.recurringPriority === 'normal' ? ' mc-event-recurring--normal' : ' mc-event-recurring--important')
              : '';
            var titleStyle = (s.isRecurring && s.recurringPriority === 'important')
              ? ' style="color:' + cu.resolveHex(s.colorIndex, defaultColorIndex, isPastel) + '"'
              : '';
            var dotColor = (s.isRecurring && s.recurringPriority !== 'important')
              ? 'var(--text3)'
              : cu.resolveHex(s.colorIndex, defaultColorIndex, isPastel);
            return '<div class="mc-event-item' + recCls + '">' +
              '<span class="mc-event-dot" style="background:' + dotColor + '"></span>' +
              '<span class="mc-event-title"' + titleStyle + '>' + escHtml(s.title) + '</span>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>';
    }).join('');

    var colHlHtml = '';
    for (var ci = 0; ci < 7; ci++) colHlHtml += '<div class="mc-col-highlight" data-col="' + ci + '"></div>';

    return '<div class="monthly-week">' +
      '<div class="monthly-col-highlights" aria-hidden="true">' + colHlHtml + '</div>' +
      '<div class="monthly-week-headers">' + headersHtml + '</div>' +
      (barsHtml ? '<div class="monthly-week-bars">' + barsHtml + '</div>' : '') +
      '<div class="monthly-week-singles">' + singlesHtml + '</div>' +
    '</div>';
  }

  function init(containerId, opts) {
    var container = document.getElementById(containerId);
    if (!container) return function () {};

    opts = opts || {};
    var onDateClick = opts.onDateClick || function (d) { App.components.DayModal.open(d); };

    var now   = new Date();
    var year  = now.getFullYear();
    var month = now.getMonth();
    var unsub = null;

    function render() {
      var todayStr  = du.toDateString(now);
      var _state    = App.store.getState();
      var schedules = _state.schedules.filter(function (s) {
        return !s.listType || s.listType === 'todo';
      });
      var defaultColorIndex = (_state.settings && typeof _state.settings.defaultColorIndex === 'number')
        ? _state.settings.defaultColorIndex : 4;
      var isPastel = !!(_state.settings && _state.settings.pastelMode);
      var days      = du.getMonthGridDaysSun(year, month);

      var rangeStart = du.toDateString(days[0]);
      var rangeEnd   = du.toDateString(days[days.length - 1]);
      schedules = expandRecurring(schedules, rangeStart, rangeEnd);

      var weeks = [];
      for (var i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

      var labelHtml = du.DAY_LABELS_SUN.map(function (lbl, i) {
        var cls = i === 6 ? ' monthly-day-label--sat' : i === 0 ? ' monthly-day-label--sun' : '';
        return '<div class="monthly-day-label' + cls + '">' + lbl + '</div>';
      }).join('');

      var weeksHtml = weeks.map(function (week) {
        return renderWeek(week, schedules, month, todayStr, onDateClick, defaultColorIndex, isPastel);
      }).join('');

      container.innerHTML =
        '<div class="monthly-cal">' +
          '<div class="monthly-cal-nav">' +
            '<button class="monthly-nav-btn" id="mc-prev"></button>' +
            '<span class="monthly-nav-title">' + du.formatKoreanMonth(year, month) + '</span>' +
            '<button class="monthly-nav-btn" id="mc-next"></button>' +
          '</div>' +
          '<div class="monthly-labels-row">' + labelHtml + '</div>' +
          '<div class="monthly-weeks-body">' + weeksHtml + '</div>' +
        '</div>';

      container.querySelector('#mc-prev').addEventListener('click', function () {
        if (--month < 0) { month = 11; year--; }
        render();
      });
      container.querySelector('#mc-next').addEventListener('click', function () {
        if (++month > 11) { month = 0; year++; }
        render();
      });

      container.querySelectorAll('[data-date]').forEach(function (el) {
        if (el.classList.contains('mc-span-bar')) {
          el.addEventListener('click', function (e) {
            e.stopPropagation();
            onDateClick(this.dataset.date);
          });
        } else {
          el.addEventListener('click', function () {
            // Other-month dates → navigate to that month instead of opening modal
            if (this.classList.contains('monthly-cell--other-month')) {
              var parts = this.dataset.date.split('-');
              year  = parseInt(parts[0], 10);
              month = parseInt(parts[1], 10) - 1;
              render();
              return;
            }
            onDateClick(this.dataset.date);
          });
        }
      });

      // Hover sync: mouseenter/leave on header or singles → toggle col-highlight behind them
      container.querySelectorAll('.monthly-week').forEach(function (weekEl) {
        var hdrs = weekEl.querySelectorAll('.monthly-cell-hdr');
        var sngs = weekEl.querySelectorAll('.monthly-singles-cell');
        var hls  = weekEl.querySelectorAll('.mc-col-highlight');
        for (var i = 0; i < 7; i++) {
          (function (targets, hl, hdr) {
            targets.forEach(function (el) {
              if (!el || !hl) return;
              el.addEventListener('mouseenter', function () {
                hl.classList.add('col-hover');
                if (hdr) hdr.classList.add('col-hover');
              });
              el.addEventListener('mouseleave', function () {
                hl.classList.remove('col-hover');
                if (hdr) hdr.classList.remove('col-hover');
              });
            });
          })([hdrs[i], sngs[i]], hls[i], hdrs[i]);
        }
      });
    }

    render();
    unsub = App.store.subscribe(render);
    return function cleanup() { unsub && unsub(); };
  }

  return { init: init };
})();
