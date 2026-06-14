window.App = window.App || {};
window.App.components = window.App.components || {};

window.App.components.DatePicker = (function () {
  var du;
  var popup = null;
  var _mode = 'single';
  var _onSelect = null;
  var _triggerEl = null;
  var _pendingStart = null;  // set after 1st click, waiting for 2nd
  var _confirmStart = null;
  var _confirmEnd = null;
  var _rangeReady = false;   // true after 2nd click; confirm button shown
  var _viewYear, _viewMonth;

  // ------------------------------------------------------------------
  // Public API
  // ------------------------------------------------------------------

  function open(opts) {
    du = App.dateUtils;
    close();

    _mode       = opts.mode || 'single';
    _onSelect   = opts.onSelect || null;
    _triggerEl  = opts.triggerEl || null;
    _pendingStart = null;
    _rangeReady   = false;

    var now = new Date();
    _viewYear  = now.getFullYear();
    _viewMonth = now.getMonth();

    if (_mode === 'single') {
      _confirmStart = opts.initialDate || du.todayString();
      _confirmEnd   = _confirmStart;
      var d = parseYMD(_confirmStart);
      if (d) { _viewYear = d.getFullYear(); _viewMonth = d.getMonth(); }
    } else {
      if (opts.pendingStart) {
        // Start date pre-locked — skip straight to end-date selection
        _pendingStart = opts.pendingStart;
        _confirmStart = opts.pendingStart;
        _confirmEnd   = null;
        _rangeReady   = false;
        var d2 = parseYMD(opts.pendingStart);
        if (d2) { _viewYear = d2.getFullYear(); _viewMonth = d2.getMonth(); }
      } else {
        _confirmStart = opts.initialStart || null;
        _confirmEnd   = opts.initialEnd   || null;
        // Show existing range as already-confirmed on open
        if (_confirmStart && _confirmEnd && _confirmStart !== _confirmEnd) {
          _rangeReady = true;
        }
        if (_confirmStart) {
          var d = parseYMD(_confirmStart);
          if (d) { _viewYear = d.getFullYear(); _viewMonth = d.getMonth(); }
        }
      }
    }

    popup = document.createElement('div');
    popup.className = 'datepicker-popup';
    document.body.appendChild(popup);

    renderPopup();
    positionPopup();

    setTimeout(function () {
      document.addEventListener('mousedown', onOutside);
    }, 0);
  }

  function close() {
    if (popup) { popup.remove(); popup = null; }
    document.removeEventListener('mousedown', onOutside);
    _pendingStart = null;
    _rangeReady   = false;
    _onSelect     = null;
    _triggerEl    = null;
  }

  // ------------------------------------------------------------------
  // Internals
  // ------------------------------------------------------------------

  function onOutside(e) {
    if (popup && !popup.contains(e.target) && e.target !== _triggerEl) {
      close();
    }
  }

  function renderPopup() {
    if (!popup) return;

    var todayStr = du.todayString();
    var title    = du.formatKoreanMonth(_viewYear, _viewMonth);
    var gridDays = du.getMonthGridDays(_viewYear, _viewMonth);

    // Hint text (range mode only, while not yet ready)
    var hintText = '';
    if (_mode === 'range' && !_rangeReady) {
      hintText = _pendingStart
        ? '<div class="datepicker-hint">종료일을 선택하세요</div>'
        : '<div class="datepicker-hint">시작일을 선택하세요</div>';
    }

    var labelHtml = du.DAY_LABELS.map(function (l, i) {
      var cls = i === 5 ? 'dp-label dp-sat' : i === 6 ? 'dp-label dp-sun' : 'dp-label';
      return '<div class="' + cls + '">' + l + '</div>';
    }).join('');

    var cellsHtml = gridDays.map(function (d) {
      var dateStr = du.toDateString(d);
      var isOther = d.getMonth() !== _viewMonth;
      var isToday = dateStr === todayStr;
      var cls     = 'dp-cell';

      if (isOther) {
        cls += ' dp-other';
      } else {
        if (isToday) cls += ' dp-today';
        cls += ' ' + getCellRangeClass(dateStr);
      }

      return '<div class="' + cls + '" data-date="' + dateStr + '">' + d.getDate() + '</div>';
    }).join('');

    // Confirm button (range mode, after 2nd click)
    var confirmHtml = '';
    if (_mode === 'range' && _rangeReady && _confirmStart && _confirmEnd) {
      confirmHtml =
        '<div class="dp-confirm-row">' +
          '<button class="dp-confirm-btn" id="dp-confirm">확인</button>' +
        '</div>';
    }

    popup.innerHTML =
      '<div class="datepicker-nav">' +
        '<button class="datepicker-nav-btn" id="dp-prev">&#8249;</button>' +
        '<span class="datepicker-nav-title">' + title + '</span>' +
        '<button class="datepicker-nav-btn" id="dp-next">&#8250;</button>' +
      '</div>' +
      hintText +
      '<div class="datepicker-grid">' + labelHtml + cellsHtml + '</div>' +
      confirmHtml;

    // nav
    popup.querySelector('#dp-prev').addEventListener('click', function (e) {
      e.stopPropagation();
      _viewMonth--;
      if (_viewMonth < 0) { _viewMonth = 11; _viewYear--; }
      renderPopup();
    });
    popup.querySelector('#dp-next').addEventListener('click', function (e) {
      e.stopPropagation();
      _viewMonth++;
      if (_viewMonth > 11) { _viewMonth = 0; _viewYear++; }
      renderPopup();
    });

    // cells — skip disabled
    popup.querySelectorAll('.dp-cell:not(.dp-other):not(.dp-disabled)').forEach(function (cell) {
      cell.addEventListener('click', function (e) {
        e.stopPropagation();
        handleCellClick(this.dataset.date);
      });
    });

    // confirm button
    var confirmBtn = popup.querySelector('#dp-confirm');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (_onSelect && _confirmStart && _confirmEnd) {
          _onSelect(_confirmStart, _confirmEnd);
        }
        close();
      });
    }

    positionPopup();
  }

  function getCellRangeClass(dateStr) {
    if (_mode === 'single') {
      return dateStr === _confirmStart ? 'dp-selected' : '';
    }

    // Range mode
    if (_pendingStart) {
      // Waiting for 2nd click — dates before start are disabled
      if (dateStr < _pendingStart) return 'dp-disabled';
      return dateStr === _pendingStart ? 'dp-pending' : '';
    }

    if (!_confirmStart || !_confirmEnd) {
      return dateStr === _confirmStart ? 'dp-selected' : '';
    }

    var s = _confirmStart;
    var e = _confirmEnd;
    if (s === e) return dateStr === s ? 'dp-selected' : '';
    if (dateStr === s) return 'dp-range-start';
    if (dateStr === e) return 'dp-range-end';
    if (dateStr > s && dateStr < e) return 'dp-in-range';
    return '';
  }

  function handleCellClick(dateStr) {
    if (_mode === 'single') {
      _confirmStart = dateStr;
      if (_onSelect) _onSelect(dateStr, dateStr);
      close();
      return;
    }

    // Range mode
    if (!_pendingStart) {
      // 1st click — or re-start after range was shown
      _pendingStart = dateStr;
      _confirmStart = dateStr;
      _confirmEnd   = null;
      _rangeReady   = false;
      renderPopup();
    } else {
      // 2nd click — finalize range, show confirm button
      var s = _pendingStart;
      var e = dateStr;
      if (e < s) { var tmp = s; s = e; e = tmp; }
      _pendingStart = null;
      _confirmStart = s;
      _confirmEnd   = e;
      _rangeReady   = true;
      renderPopup(); // shows range highlight + 확인 button; does NOT close
    }
  }

  function positionPopup() {
    if (!popup || !_triggerEl) return;
    var rect   = _triggerEl.getBoundingClientRect();
    var popupW = 268;
    var popupH = 340; // slightly taller to account for confirm button
    var left   = Math.max(8, Math.min(rect.left, window.innerWidth  - popupW - 8));
    var top    = rect.bottom + 4;
    if (top + popupH > window.innerHeight) top = Math.max(8, rect.top - popupH - 4);
    popup.style.left = left + 'px';
    popup.style.top  = top  + 'px';
  }

  function parseYMD(str) {
    if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
    var p = str.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return (d.getDate() === +p[2]) ? d : null;
  }

  return { open: open, close: close };
})();
