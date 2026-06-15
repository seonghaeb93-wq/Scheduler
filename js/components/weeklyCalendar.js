window.App = window.App || {};
window.App.components = window.App.components || {};

window.App.components.WeeklyCalendar = (function () {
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

  function init(containerId, opts) {
    var container = document.getElementById(containerId);
    if (!container) return function () {};

    opts = opts || {};
    var onDateClick = opts.onDateClick || null;
    var unsub = null;

    function render() {
      var now      = new Date();
      var todayStr = du.toDateString(now);
      var _wcState = App.store.getState();
      var _wcDefault = (_wcState.settings && typeof _wcState.settings.defaultColorIndex === 'number')
        ? _wcState.settings.defaultColorIndex : 4;
      var _wcPastel = !!(_wcState.settings && _wcState.settings.pastelMode);
      var schedules = _wcState.schedules.filter(function (s) {
        return !s.listType || s.listType === 'todo';
      });
      var days     = du.getWeekDays(now);

      var weekStartStr = du.toDateString(days[0]);
      var weekEndStr   = du.toDateString(days[6]);

      schedules = expandRecurring(schedules, weekStartStr, weekEndStr);

      // Split schedules
      var singleMap  = {};
      var multiSpans = [];

      days.forEach(function (d) { singleMap[du.toDateString(d)] = []; });

      schedules.forEach(function (s) {
        if (s.startDate === s.endDate) {
          if (singleMap[s.startDate]) singleMap[s.startDate].push(s);
        } else if (s.startDate <= weekEndStr && s.endDate >= weekStartStr) {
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

      var tracks = assignTracks(multiSpans, weekStartStr);

      // --- 1) Labels ---
      var labelHtml = du.DAY_LABELS.map(function (lbl, i) {
        var cls = i === 5 ? ' weekly-day-label--sat' : i === 6 ? ' weekly-day-label--sun' : '';
        return '<div class="weekly-day-label' + cls + '">' + lbl + '</div>';
      }).join('');

      // --- 2) Date number headers ---
      var headersHtml = days.map(function (d, i) {
        var dateStr = du.toDateString(d);
        var isToday = dateStr === todayStr;
        var cls = 'weekly-cell-hdr';
        if (i === 5) cls += ' weekly-cell--sat';
        else if (i === 6) cls += ' weekly-cell--sun';
        if (isToday) cls += ' weekly-cell--today';

        var holiday = App.holidayUtils ? App.holidayUtils.getHoliday(dateStr) : null;
        if (holiday) cls += ' weekly-cell--holiday';

        var lunar = App.lunarUtils.getLunarDate(dateStr);
        var lunarHtml = lunar
          ? '<span class="cell-lunar">' + (lunar.isLeap ? '윤' : '') + lunar.month + '.' + lunar.day + '</span>'
          : '';
        var holidayHtml = holiday ? '<span class="cell-holiday">' + escHtml(holiday) + '</span>' : '';
        return '<div class="' + cls + '" data-date="' + dateStr + '">' +
          '<span class="weekly-cell-num">' + d.getDate() + lunarHtml + '</span>' +
          holidayHtml +
        '</div>';
      }).join('');

      // --- 3) Multi-day span bars ---
      var barsHtml = multiSpans.map(function (s, i) {
        var cs      = clamp(daysBetween(weekStartStr, s.startDate), 0, 6);
        var ce      = clamp(daysBetween(weekStartStr, s.endDate),   0, 6);
        var isStart = s.startDate >= weekStartStr;
        var isEnd   = s.endDate   <= weekEndStr;
        var track   = tracks[i];

        var shapeClass = isStart && isEnd ? 'mc-span-full'
                       : isStart          ? 'mc-span-start'
                       : isEnd            ? 'mc-span-end'
                       :                    'mc-span-mid';

        var isRec = !!s.isRecurring;
        var bgColor = isRec ? 'var(--bg)' : cu.resolveHex(s.colorIndex, _wcDefault, _wcPastel);
        var recSpanCls = isRec
          ? (s.recurringPriority === 'important' ? ' mc-span-bar--rec-important' : ' mc-span-bar--rec-normal')
          : '';
        var titleColorAttr = (isRec && s.recurringPriority === 'important')
          ? ' style="color:' + cu.resolveHex(s.colorIndex, _wcDefault, _wcPastel) + '"'
          : '';

        var style = 'grid-column:' + (cs + 1) + '/' + (ce + 2) +
                    ';grid-row:'   + (track + 1) +
                    ';background:' + bgColor;

        return '<div class="mc-span-bar ' + shapeClass + recSpanCls + '" style="' + style + '" data-date="' + s.startDate + '">' +
          '<span class="mc-span-title"' + titleColorAttr + '>' + escHtml(s.title) + '</span>' +
        '</div>';
      }).join('');

      // --- 4) Single-day events per column ---
      var singlesHtml = days.map(function (d) {
        var dateStr = du.toDateString(d);
        var events  = singleMap[dateStr] || [];
        if (!events.length) return '<div class="weekly-singles-cell" data-date="' + dateStr + '"></div>';
        return '<div class="weekly-singles-cell" data-date="' + dateStr + '">' +
          '<div class="mc-events">' +
            events.map(function (s) {
              var recCls = s.isRecurring
                ? (s.recurringPriority === 'normal' ? ' mc-event-recurring--normal' : ' mc-event-recurring--important')
                : '';
              var titleStyle = (s.isRecurring && s.recurringPriority === 'important')
                ? ' style="color:' + cu.resolveHex(s.colorIndex, _wcDefault, _wcPastel) + '"'
                : '';
              var dotColor = (s.isRecurring && s.recurringPriority !== 'important')
                ? 'var(--text3)'
                : cu.resolveHex(s.colorIndex, _wcDefault, _wcPastel);
              return '<div class="mc-event-item' + recCls + '">' +
                '<span class="mc-event-dot" style="background:' + dotColor + '"></span>' +
                '<span class="mc-event-title"' + titleStyle + '>' + escHtml(s.title) + '</span>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>';
      }).join('');

      var weekStart = days[0];
      var weekEnd   = days[6];
      var headerTxt = (weekStart.getMonth() === weekEnd.getMonth())
        ? (weekStart.getMonth() + 1) + '월 ' + weekStart.getDate() + '일 ~ ' + weekEnd.getDate() + '일'
        : (weekStart.getMonth() + 1) + '월 ' + weekStart.getDate() + '일 ~ ' + (weekEnd.getMonth() + 1) + '월 ' + weekEnd.getDate() + '일';

      var wColHlHtml = '';
      for (var ci = 0; ci < 7; ci++) wColHlHtml += '<div class="wc-col-highlight" data-col="' + ci + '"></div>';

      container.innerHTML =
        '<div class="weekly-cal-wrapper card">' +
          '<div class="weekly-cal-header">&#128197; 이번 주 &nbsp;<span style="font-weight:400;color:var(--text2);font-size:.82rem">' + headerTxt + '</span></div>' +
          '<div class="weekly-cal-grid">' +
            labelHtml +
          '</div>' +
          '<div class="weekly-week-body">' +
            '<div class="weekly-col-highlights" aria-hidden="true">' + wColHlHtml + '</div>' +
            '<div class="weekly-week-headers">' + headersHtml + '</div>' +
            (barsHtml ? '<div class="weekly-week-bars">' + barsHtml + '</div>' : '') +
            '<div class="weekly-week-singles">' + singlesHtml + '</div>' +
          '</div>' +
        '</div>';

      if (onDateClick) {
        container.querySelectorAll('[data-date]').forEach(function (el) {
          if (el.classList.contains('mc-span-bar')) {
            el.addEventListener('click', function (e) {
              e.stopPropagation();
              onDateClick(this.dataset.date);
            });
          } else {
            el.addEventListener('click', function () {
              onDateClick(this.dataset.date);
            });
          }
        });
      }

      // Hover sync: mouseenter/leave on header or singles → toggle col-highlight behind them
      var hdrs = container.querySelectorAll('.weekly-cell-hdr');
      var sngs = container.querySelectorAll('.weekly-singles-cell');
      var hls  = container.querySelectorAll('.wc-col-highlight');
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
    }

    render();
    unsub = App.store.subscribe(render);
    return function cleanup() { unsub && unsub(); };
  }

  return { init: init };
})();
