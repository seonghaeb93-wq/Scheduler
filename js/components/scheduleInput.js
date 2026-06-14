window.App = window.App || {};
window.App.components = window.App.components || {};

window.App.components.ScheduleInput = (function () {
  var cu = App.colorUtils;
  var du = App.dateUtils;

  /*
   * init(containerId, opts)
   * opts: { showToggle, showDraftBanner, initialDate, onRegister }
   * returns cleanup function
   */
  function init(containerId, opts) {
    var container = document.getElementById(containerId);
    if (!container) return function () {};

    opts = opts || {};
    var showToggle      = opts.showToggle !== false;
    var showDraftBanner = opts.showDraftBanner !== false;
    var onRegister      = opts.onRegister || null;

    // --- component state ---
    var SI_OPEN_KEY = 'sched_si_open';
    var isOpen = false; // 기본 접힘
    try { var _saved = localStorage.getItem(SI_OPEN_KEY); if (_saved !== null) isOpen = JSON.parse(_saved); } catch(e) {}
    var title      = '';
    var listType   = 'todo'; // 'todo' | 'someday'
    var dateMode   = 'single';
    var startDate  = opts.initialDate || du.todayString();
    var endDate    = opts.initialDate || du.todayString();
    var timeVal       = '09:00';
    var endTimeVal    = '';
    var memo          = '';
    var timeActivated = false; // true after user first clicks/changes the start time field
    var savedFbTimer  = null;
    var warnTimer     = null;
    var isRecurring       = false;
    var recurringFrom     = du.todayString();
    var recurringUntil    = '';
    var recurringPriority = 'normal';
    var recurringDays     = [];

    function getDefaultColor() {
      var s = App.store.getState().settings;
      return typeof s.defaultColorIndex === 'number' ? s.defaultColorIndex : 4;
    }

    var manualColorIndex = null;       // null = 직접 선택 안 함
    var userPickedColor  = false;
    var colorIndex       = getDefaultColor();  // 화면 표시용 (항상 숫자)

    // edit mode: pre-fill from existing schedule
    var editScheduleId = null;
    if (opts.initialSchedule) {
      var _s       = opts.initialSchedule;
      editScheduleId   = _s.id;
      title            = _s.title      || '';
      listType         = _s.listType   || 'todo';
      startDate        = _s.startDate  || du.todayString();
      endDate          = _s.endDate    || startDate;
      dateMode         = (_s.endDate && _s.endDate !== _s.startDate) ? 'range' : 'single';
      timeVal          = _s.startTime  || '09:00';
      endTimeVal       = _s.endTime    || '';
      memo             = _s.memo       || '';
      timeActivated    = !!_s.startTime;
      manualColorIndex = typeof _s.colorIndex === 'number' ? _s.colorIndex : null;
      userPickedColor  = typeof _s.colorIndex === 'number';
      colorIndex       = userPickedColor
        ? cu.resolve(_s.title || '', App.store.getState().settings.keywordMappings || [], _s.colorIndex)
        : getDefaultColor();
      isRecurring       = !!_s.isRecurring;
      recurringFrom     = _s.recurringFrom  || du.todayString();
      recurringUntil    = _s.recurringUntil || '';
      recurringPriority = _s.recurringPriority || 'normal';
      recurringDays     = _s.recurringDays ? _s.recurringDays.slice() : [];
    }

    function resetForm() {
      title        = '';
      listType     = 'todo';
      dateMode     = 'single';
      startDate    = du.todayString();
      endDate      = du.todayString();
      timeVal       = '09:00';
      endTimeVal    = '';
      memo          = '';
      timeActivated = false;
      manualColorIndex  = null;
      userPickedColor   = false;
      colorIndex        = getDefaultColor();
      isRecurring       = false;
      recurringFrom     = du.todayString();
      recurringUntil    = '';
      recurringPriority = 'normal';
      recurringDays     = [];
      App.components.DatePicker.close();
      render();
    }

    // ----------------------------------------------------------------
    // Render
    // ----------------------------------------------------------------
    function render() {
      var hasDraft = showDraftBanner && App.storage.loadDraft() !== null;

      var draftHtml = '';
      if (hasDraft) {
        draftHtml = '<div class="draft-banner" id="si-draft-banner">' +
          '<div class="draft-banner__row">' +
            '<span>임시 저장된 내용이 있습니다.</span>' +
            '<button class="btn btn--sm btn--secondary" id="si-restore-btn">불러오기</button>' +
            '<button class="btn btn--sm" id="si-dismiss-draft-btn" style="color:var(--text3)">무시</button>' +
          '</div>' +
          '<p class="draft-banner__hint">무시를 누르면 임시 저장된 내용이 삭제됩니다.</p>' +
          '</div>';
      }

      var colorBtns = cu.PALETTE.map(function (c, i) {
        var active = i === colorIndex ? ' color-btn--active' : '';
        return '<button class="color-btn color-swatch-' + i + active + '" data-ci="' + i + '" title="' + c.name + '"></button>';
      }).join('');

      // ---- Date section HTML ----
      var dateHtml;
      if (dateMode === 'single') {
        dateHtml =
          '<div class="date-input-group">' +
            '<input type="text" class="form-input" id="si-start-text" ' +
              'placeholder="YYYY-MM-DD" maxlength="10" value="' + startDate + '" autocomplete="off">' +
            '<button class="btn--cal-icon" id="si-cal-btn" title="캘린더에서 선택">&#128197;</button>' +
          '</div>';
      } else {
        dateHtml =
          '<div class="date-range-row">' +
            '<input type="text" class="form-input" id="si-start-text" ' +
              'placeholder="YYYY-MM-DD" maxlength="10" value="' + startDate + '" autocomplete="off">' +
            '<span class="date-sep">~</span>' +
            '<input type="text" class="form-input" id="si-end-text" ' +
              'placeholder="YYYY-MM-DD" maxlength="10" value="' + endDate + '" autocomplete="off">' +
            '<button class="btn--cal-icon" id="si-cal-btn" title="기간 선택">&#128197;</button>' +
          '</div>' +
          '<div class="si-date-warn" id="si-date-warn"></div>';
      }

      var toggleHtml = showToggle
        ? '<button class="si-toggle-pm' + (isOpen ? ' open' : '') + '" id="si-toggle-btn"></button>'
        : '';

      var isSomeday = listType === 'someday';

      container.innerHTML =
        '<div class="si-wrapper card">' +
          (showToggle
            ? '<div class="si-header" id="si-header-row">' +
                '<span class="si-header-left">&#128197; 일정 추가</span>' +
                toggleHtml +
              '</div>'
            : '') +
          draftHtml +
          '<div class="si-body' + (isOpen ? ' si-body--open' : '') + '" id="si-body">' +
            '<div class="si-body-inner">' +
              '<div class="form-row" style="margin-top:12px">' +
                '<input type="text" class="form-input" id="si-title" ' +
                  'placeholder="일정 제목을 입력하세요" value="' + escHtml(title) + '" autocomplete="off">' +
              '</div>' +
              '<div class="form-row si-date-mode-row">' +
                '<span class="si-date-label">List</span>' +
                '<div class="date-mode-toggle">' +
                  '<button class="date-mode-btn' + (!isSomeday ? ' date-mode-btn--active' : '') + '" id="si-list-todo"' + (isRecurring ? ' disabled' : '') + '>To-Do</button>' +
                  '<button class="date-mode-btn' + (isSomeday ? ' date-mode-btn--active' : '') + '" id="si-list-someday"' + (isRecurring ? ' disabled' : '') + '>Someday</button>' +
                '</div>' +
                '<div class="si-rec-toggle-wrap" style="visibility:hidden">' +
                  '<span class="si-rec-label">반복</span>' +
                  '<button class="app-toggle" style="pointer-events:none"></button>' +
                '</div>' +
              '</div>' +
              (!isSomeday
                ? '<div class="form-row si-date-mode-row">' +
                    '<span class="si-date-label">날짜</span>' +
                    '<div class="date-mode-toggle">' +
                      '<button class="date-mode-btn' + (!isRecurring && dateMode === 'single' ? ' date-mode-btn--active' : '') + '" id="si-mode-single"' + (isRecurring ? ' disabled' : '') + '>단일 설정</button>' +
                      '<button class="date-mode-btn' + (!isRecurring && dateMode === 'range'  ? ' date-mode-btn--active' : '') + '" id="si-mode-range"'  + (isRecurring ? ' disabled' : '') + '>연속 설정</button>' +
                    '</div>' +
                    '<div class="si-rec-toggle-wrap">' +
                      '<span class="si-rec-label">반복</span>' +
                      '<button class="app-toggle' + (isRecurring ? ' on' : '') + '" id="si-mode-recurring"></button>' +
                    '</div>' +
                  '</div>' +
                  (isRecurring
                    ? '<div class="form-row">' +
                        '<label class="form-label">반복 기간</label>' +
                        '<div class="si-time-row">' +
                          '<input type="text" class="form-input" id="si-rec-from" placeholder="YYYY.MM.DD" maxlength="10" value="' + toDisplayDate(recurringFrom) + '" autocomplete="off">' +
                          '<span class="si-time-sep">~</span>' +
                          '<input type="text" class="form-input" id="si-rec-until" placeholder="YYYY.MM.DD" maxlength="10" value="' + toDisplayDate(recurringUntil) + '" autocomplete="off">' +
                        '</div>' +
                      '</div>' +
                      '<div class="form-row">' +
                        '<label class="form-label">요일</label>' +
                        '<div class="si-day-row">' +
                          ['일','월','화','수','목','금','토'].map(function (lbl, i) {
                            return '<button class="si-day-btn' + (recurringDays.indexOf(i) !== -1 ? ' si-day-btn--active' : '') + '" data-day="' + i + '">' + lbl + '</button>';
                          }).join('') +
                        '</div>' +
                      '</div>' +
                      '<div class="form-row">' +
                        '<div class="date-mode-toggle">' +
                          '<button class="date-mode-btn' + (recurringPriority === 'important' ? ' date-mode-btn--active' : '') + '" id="si-rec-imp">중요</button>' +
                          '<button class="date-mode-btn' + (recurringPriority === 'normal'    ? ' date-mode-btn--active' : '') + '" id="si-rec-nor">일반</button>' +
                        '</div>' +
                      '</div>'
                    : '<div class="form-row">' + dateHtml + '</div>') +
                  '<div class="form-row">' +
                    '<label class="form-label">시간 <span style="font-weight:400;color:var(--text3)">' + (!isRecurring && dateMode === 'range' ? '(기간 설정 시 사용 불가)' : '(선택)') + '</span></label>' +
                    '<div class="si-time-row">' +
                      '<input type="time" class="form-input" id="si-time"' + (!isRecurring && dateMode === 'range' ? ' disabled' : '') + ' data-activated="' + timeActivated + '">' +
                      '<span class="si-time-sep">~</span>' +
                      '<input type="time" class="form-input" id="si-end-time"' + (!isRecurring && dateMode === 'range' ? ' disabled' : '') + '>' +
                    '</div>' +
                  '</div>'
                : '') +
              '<div class="form-row">' +
                '<label class="form-label">중요도 색상</label>' +
                '<div class="color-picker' + (isRecurring && recurringPriority !== 'important' ? ' color-picker--disabled' : '') + '" id="si-color-picker">' + colorBtns + '</div>' +
              '</div>' +
              '<div class="form-row">' +
                '<label class="form-label">메모 <span style="font-weight:400;color:var(--text3)">(선택)</span></label>' +
                '<textarea class="form-input si-memo" id="si-memo" placeholder="메모를 입력하세요" rows="2"></textarea>' +
              '</div>' +
              '<div class="si-actions">' +
                (editScheduleId ? '' : '<button class="btn btn--secondary" id="si-draft-btn">임시 저장</button>') +
                '<button class="btn btn--primary" id="si-register-btn">' + (editScheduleId ? '수정 완료' : '저장') + '</button>' +
                '<button class="btn--icon" id="si-reset-btn" title="초기화">&#128465;</button>' +
              '</div>' +
              '<div class="saved-feedback" id="si-feedback"></div>' +
            '</div>' +
          '</div>' +
        '</div>';

      // Explicitly set .value on time inputs — HTML attribute alone may not initialize
      // <input type="time"> correctly when injected via innerHTML on Windows/Chrome.
      // Skip when non-recurring range mode: inputs are disabled and should show empty placeholder.
      if (isRecurring || dateMode !== 'range') {
        var _tEl  = container.querySelector('#si-time');
        var _etEl = container.querySelector('#si-end-time');
        if (_tEl)  { _tEl.value  = timeVal;    _tEl.dataset.activated  = String(timeActivated); }
        if (_etEl) { _etEl.value = endTimeVal; }
      }
      var _memoEl = container.querySelector('#si-memo');
      if (_memoEl) _memoEl.value = memo;

      attachListeners();
    }

    // ----------------------------------------------------------------
    // Helpers
    // ----------------------------------------------------------------
    function updateColorPicker(ci) {
      var picker = container.querySelector('#si-color-picker');
      if (!picker) return;
      picker.querySelectorAll('.color-btn').forEach(function (b) {
        b.classList.toggle('color-btn--active', parseInt(b.dataset.ci, 10) === ci);
      });
    }

    function isValidDate(str) {
      if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
      var p = str.split('-');
      var d = new Date(+p[0], +p[1] - 1, +p[2]);
      return d.getFullYear() === +p[0] && d.getMonth() === +p[1] - 1 && d.getDate() === +p[2];
    }

    // Auto-format date text: digits only → YYYY-MM-DD
    function formatDateInput(el) {
      var raw = el.value.replace(/[^0-9]/g, '').slice(0, 8);
      var out = '';
      for (var i = 0; i < raw.length; i++) {
        if (i === 4 || i === 6) out += '-';
        out += raw[i];
      }
      el.value = out;
    }

    function showDateWarn(msg) {
      var el = container.querySelector('#si-date-warn');
      if (!el) return;
      el.textContent = msg;
      if (warnTimer) clearTimeout(warnTimer);
      warnTimer = setTimeout(function () {
        var w = container.querySelector('#si-date-warn');
        if (w) w.textContent = '';
      }, 2500);
    }

    function showFeedback(msg) {
      var fb = container.querySelector('#si-feedback');
      if (!fb) return;
      fb.textContent = msg;
      if (savedFbTimer) clearTimeout(savedFbTimer);
      savedFbTimer = setTimeout(function () {
        var el = container.querySelector('#si-feedback');
        if (el) el.textContent = '';
      }, 2500);
    }

    // ----------------------------------------------------------------
    // Event listeners
    // ----------------------------------------------------------------
    function attachListeners() {

      // ---------- toggle ----------
      var headerRow = container.querySelector('#si-header-row');
      if (headerRow) {
        headerRow.addEventListener('click', function () {
          isOpen = !isOpen;
          try { localStorage.setItem(SI_OPEN_KEY, JSON.stringify(isOpen)); } catch(e) {}
          var body = container.querySelector('#si-body');
          if (body) {
            if (isOpen) {
              body.style.overflow = 'hidden';
              body.classList.add('si-body--open');
              body.addEventListener('transitionend', function onEnd() {
                body.removeEventListener('transitionend', onEnd);
                body.style.overflow = 'visible';
              });
            } else {
              body.style.overflow = 'hidden';
              body.classList.remove('si-body--open');
            }
          }
          var btn = container.querySelector('#si-toggle-btn');
          if (btn) btn.classList.toggle('open', isOpen);
        });
      }

      // ---------- draft ----------
      var restoreBtn = container.querySelector('#si-restore-btn');
      if (restoreBtn) {
        restoreBtn.addEventListener('click', function () {
          var draft = App.storage.loadDraft();
          if (!draft) return;
          title        = draft.title || '';
          startDate    = draft.startDate || du.todayString();
          endDate      = draft.endDate  || startDate;
          timeVal      = draft.startTime || '09:00';
          endTimeVal   = draft.endTime   || '';
          manualColorIndex = typeof draft.colorIndex === 'number' ? draft.colorIndex : null;
          userPickedColor  = typeof draft.colorIndex === 'number';
          colorIndex = userPickedColor
            ? cu.resolve(draft.title || '', App.store.getState().settings.keywordMappings || [], draft.colorIndex)
            : getDefaultColor();
          dateMode          = (draft.endDate && draft.endDate !== draft.startDate) ? 'range' : 'single';
          isRecurring       = !!draft.isRecurring;
          recurringFrom     = draft.recurringFrom     || du.todayString();
          recurringUntil    = draft.recurringUntil    || '';
          recurringPriority = draft.recurringPriority || 'normal';
          recurringDays     = draft.recurringDays     ? draft.recurringDays.slice() : [];
          App.storage.clearDraft();
          render();
          showFeedback('불러왔습니다');
        });
      }

      var dismissBtn = container.querySelector('#si-dismiss-draft-btn');
      if (dismissBtn) {
        dismissBtn.addEventListener('click', function () {
          App.storage.clearDraft();
          var banner = container.querySelector('#si-draft-banner');
          if (banner) banner.remove();
        });
      }

      // ---------- title (auto-color) ----------
      var titleInput = container.querySelector('#si-title');
      if (titleInput) {
        titleInput.addEventListener('input', function () {
          title = this.value;
          var mappings = App.store.getState().settings.keywordMappings || [];
          var fallback = manualColorIndex !== null ? manualColorIndex : getDefaultColor();
          var resolved = cu.resolve(title, mappings, fallback);
          if (resolved !== colorIndex) {
            colorIndex = resolved;
            updateColorPicker(colorIndex);
          }
        });
      }

      // ---------- list type ----------
      var listTodo    = container.querySelector('#si-list-todo');
      var listSomeday = container.querySelector('#si-list-someday');
      if (listTodo) {
        listTodo.addEventListener('click', function () {
          if (listType === 'todo') return;
          listType = 'todo';
          render();
        });
      }
      if (listSomeday) {
        listSomeday.addEventListener('click', function () {
          if (listType === 'someday') return;
          listType = 'someday';
          App.components.DatePicker.close();
          render();
        });
      }

      // ---------- date mode ----------
      var modeSingle = container.querySelector('#si-mode-single');
      var modeRange  = container.querySelector('#si-mode-range');
      if (modeSingle) {
        modeSingle.addEventListener('click', function () {
          if (dateMode === 'single') return;
          dateMode = 'single';
          endDate  = startDate;
          App.components.DatePicker.close();
          render();
        });
      }
      if (modeRange) {
        modeRange.addEventListener('click', function () {
          if (dateMode === 'range') return;
          dateMode = 'range';
          App.components.DatePicker.close();
          render();
        });
      }

      // ---------- start date text input ----------
      var startText = container.querySelector('#si-start-text');
      if (startText) {
        startText.addEventListener('input', function () { formatDateInput(this); });
        startText.addEventListener('blur', function () {
          var val = this.value;
          if (!val) { this.value = startDate; return; }
          if (isValidDate(val)) {
            startDate = val;
            if (dateMode === 'single') endDate = startDate;
            // If endDate is now before startDate, reset it
            if (dateMode === 'range' && endDate < startDate) {
              endDate = startDate;
              var endEl = container.querySelector('#si-end-text');
              if (endEl) endEl.value = endDate;
            }
          } else {
            this.value = startDate;
            showDateWarn('날짜 형식이 올바르지 않습니다. (YYYY-MM-DD)');
          }
        });
      }

      // ---------- end date text input (range mode) ----------
      var endText = container.querySelector('#si-end-text');
      if (endText) {
        endText.addEventListener('input', function () { formatDateInput(this); });
        endText.addEventListener('blur', function () {
          var val = this.value;
          if (!val) { this.value = endDate; return; }
          if (isValidDate(val)) {
            if (val < startDate) {
              this.value = endDate; // revert
              showDateWarn('종료일은 시작일(' + startDate + ')보다 이전일 수 없습니다.');
            } else {
              endDate = val;
            }
          } else {
            this.value = endDate;
            showDateWarn('날짜 형식이 올바르지 않습니다. (YYYY-MM-DD)');
          }
        });
      }

      // ---------- calendar button ----------
      var calBtn = container.querySelector('#si-cal-btn');
      if (calBtn) {
        calBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          if (dateMode === 'single') {
            App.components.DatePicker.open({
              mode:        'single',
              initialDate: startDate,
              triggerEl:   calBtn,
              onSelect:    function (s) {
                startDate = s;
                endDate   = s;
                var el = container.querySelector('#si-start-text');
                if (el) el.value = s;
              },
            });
          } else {
            var rangeOpts = {
              mode:      'range',
              triggerEl: calBtn,
              onSelect:  function (s, en) {
                startDate = s;
                endDate   = en;
                var sEl = container.querySelector('#si-start-text');
                var eEl = container.querySelector('#si-end-text');
                if (sEl) sEl.value = s;
                if (eEl) eEl.value = en;
              },
            };
            if (startDate === endDate) {
              // Same start/end: pre-lock start, skip straight to end-date selection
              rangeOpts.pendingStart = startDate;
            } else {
              // Already has a real range: show it highlighted
              rangeOpts.initialStart = startDate;
              rangeOpts.initialEnd   = endDate;
            }
            App.components.DatePicker.open(rangeOpts);
          }
        });
      }

      // ---------- time ----------
      var timeInput = container.querySelector('#si-time');
      if (timeInput) {
        timeInput.addEventListener('focus', function () {
          if (!timeActivated) {
            timeActivated = true;
            this.dataset.activated = 'true';
          }
        });
        timeInput.addEventListener('change', function () {
          timeVal = this.value;
          timeActivated = true;
          this.dataset.activated = 'true';
        });
      }
      var endTimeInput = container.querySelector('#si-end-time');
      if (endTimeInput) {
        endTimeInput.addEventListener('change', function () { endTimeVal = this.value; });
      }

      // ---------- memo ----------
      var memoInput = container.querySelector('#si-memo');
      if (memoInput) {
        memoInput.addEventListener('input', function () { memo = this.value; });
      }

      // ---------- recurring mode button ----------
      var recModeBtn = container.querySelector('#si-mode-recurring');
      if (recModeBtn) {
        recModeBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          isRecurring = !isRecurring;
          if (isRecurring) {
            recurringFrom = startDate || du.todayString();
            App.components.DatePicker.close();
          }
          render();
        });
      }
      // ---------- recurring date range ----------
      var recFrom = container.querySelector('#si-rec-from');
      if (recFrom) {
        recFrom.addEventListener('input', function () { formatRecurringInput(this); });
        recFrom.addEventListener('blur', function () {
          var v = fromDisplayDate(this.value);
          if (v) recurringFrom = v; else this.value = toDisplayDate(recurringFrom);
        });
      }
      var recUntil = container.querySelector('#si-rec-until');
      if (recUntil) {
        recUntil.addEventListener('input', function () { formatRecurringInput(this); });
        recUntil.addEventListener('blur', function () {
          var v = fromDisplayDate(this.value);
          if (v) recurringUntil = v; else this.value = toDisplayDate(recurringUntil);
        });
      }
      // ---------- day-of-week buttons ----------
      container.querySelectorAll('.si-day-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var day = parseInt(this.dataset.day, 10);
          var idx = recurringDays.indexOf(day);
          if (idx !== -1) {
            recurringDays = recurringDays.filter(function (d) { return d !== day; });
          } else {
            recurringDays = recurringDays.concat([day]).sort(function (a, b) { return a - b; });
          }
          this.classList.toggle('si-day-btn--active', recurringDays.indexOf(day) !== -1);
        });
      });
      // ---------- recurring priority ----------
      var recImp = container.querySelector('#si-rec-imp');
      var recNor = container.querySelector('#si-rec-nor');
      if (recImp) {
        recImp.addEventListener('click', function () {
          recurringPriority = 'important';
          render();
        });
      }
      if (recNor) {
        recNor.addEventListener('click', function () {
          recurringPriority = 'normal';
          render();
        });
      }

      // ---------- color picker ----------
      var picker = container.querySelector('#si-color-picker');
      if (picker) {
        picker.addEventListener('click', function (e) {
          var btn = e.target.closest('.color-btn');
          if (!btn) return;
          manualColorIndex = parseInt(btn.dataset.ci, 10);
          userPickedColor  = true;
          var mappings = App.store.getState().settings.keywordMappings || [];
          colorIndex = cu.resolve(title, mappings, manualColorIndex);
          updateColorPicker(colorIndex);
        });
      }

      // ---------- draft save ----------
      var draftBtn = container.querySelector('#si-draft-btn');
      if (draftBtn) {
        draftBtn.addEventListener('click', function () {
          var t = container.querySelector('#si-title');
          var currentTitle = (t ? t.value : title).trim();
          if (!currentTitle) {
            if (t) {
              t.focus();
              t.style.borderColor = 'var(--danger)';
              setTimeout(function () { if (t) t.style.borderColor = ''; }, 1500);
            }
            return;
          }
          var st = container.querySelector('#si-start-text');
          var et = container.querySelector('#si-end-text');
          var tm = container.querySelector('#si-time');
          var etm = container.querySelector('#si-end-time');
          App.storage.saveDraft({
            title:             currentTitle,
            startDate:         st  ? st.value  : startDate,
            endDate:           et  ? et.value  : endDate,
            startTime:         tm  ? tm.value  : timeVal,
            endTime:           etm ? etm.value : endTimeVal,
            colorIndex:        colorIndex,
            savedAt:           new Date().toISOString(),
            isRecurring:       isRecurring,
            recurringFrom:     recurringFrom,
            recurringUntil:    recurringUntil,
            recurringPriority: recurringPriority,
            recurringDays:     recurringDays,
          });
          resetForm();
        });
      }

      // ---------- save (저장) ----------
      var regBtn = container.querySelector('#si-register-btn');
      if (regBtn) {
        regBtn.addEventListener('click', function () {
          var t   = container.querySelector('#si-title');
          var st  = container.querySelector('#si-start-text');
          var et  = container.querySelector('#si-end-text');
          var tm  = container.querySelector('#si-time');
          var etm = container.querySelector('#si-end-time');

          var currentTitle = (t ? t.value : title).trim();
          if (!currentTitle) {
            if (t) {
              t.focus();
              t.style.borderColor = 'var(--danger)';
              setTimeout(function () { t.style.borderColor = ''; }, 1500);
            }
            return;
          }

          var memoEl   = container.querySelector('#si-memo');
          var memoVal  = (memoEl ? memoEl.value : memo).trim() || null;

          var sd, ed, sTime, eTime;
          if (listType === 'someday') {
            sd    = du.todayString();
            ed    = du.todayString();
            sTime = null;
            eTime = null;
          } else if (isRecurring) {
            var _recFromEl  = container.querySelector('#si-rec-from');
            var _recUntilEl = container.querySelector('#si-rec-until');
            var _rf = fromDisplayDate(_recFromEl  ? _recFromEl.value  : toDisplayDate(recurringFrom));
            var _ru = fromDisplayDate(_recUntilEl ? _recUntilEl.value : toDisplayDate(recurringUntil));
            if (_rf) recurringFrom  = _rf;
            if (_ru) recurringUntil = _ru;
            sd    = recurringFrom  || du.todayString();
            ed    = sd;
            sTime = (timeActivated && tm && tm.value) ? tm.value : null;
            eTime = endTimeVal || null;
          } else {
            sd    = (st  ? st.value  : startDate) || du.todayString();
            ed    = dateMode === 'range' ? ((et ? et.value : endDate) || sd) : sd;
            sTime = (dateMode !== 'range' && timeActivated && tm && tm.value) ? tm.value : null;
            eTime = (dateMode !== 'range' && endTimeVal) ? endTimeVal : null;
            if (!isValidDate(sd)) { showDateWarn('시작일이 올바르지 않습니다.'); return; }
            if (!isValidDate(ed)) { showDateWarn('종료일이 올바르지 않습니다.'); return; }
            if (ed < sd)          { showDateWarn('종료일은 시작일보다 이전일 수 없습니다.'); return; }
          }

          // 저장할 colorIndex 계산: 직접 선택 → 숫자, 키워드 매칭 → 숫자, 기본값 → null
          var _saveMappings = App.store.getState().settings.keywordMappings || [];
          var _lower = currentTitle.toLowerCase();
          var _kwColor = null;
          for (var _ki = 0; _ki < _saveMappings.length; _ki++) {
            if (_lower.indexOf(_saveMappings[_ki].keyword.toLowerCase()) !== -1) {
              _kwColor = _saveMappings[_ki].colorIndex; break;
            }
          }
          var saveColorIndex = userPickedColor ? colorIndex
                             : (_kwColor !== null ? _kwColor : null);

          if (editScheduleId) {
            App.store.updateSchedule(editScheduleId, {
              title:             currentTitle,
              startDate:         sd,
              endDate:           ed,
              startTime:         sTime,
              endTime:           eTime,
              colorIndex:        saveColorIndex,
              memo:              memoVal,
              listType:          listType,
              isRecurring:       isRecurring || false,
              recurringFrom:     isRecurring ? (recurringFrom || null) : null,
              recurringUntil:    isRecurring ? (recurringUntil || null) : null,
              recurringPriority: isRecurring ? recurringPriority : null,
              recurringDays:     isRecurring ? recurringDays : [],
            });
            showFeedback('수정되었습니다!');
            if (onRegister) onRegister();
          } else {
            App.store.addSchedule({
              title:             currentTitle,
              startDate:         sd,
              endDate:           ed,
              startTime:         sTime,
              endTime:           eTime,
              colorIndex:        saveColorIndex,
              memo:              memoVal,
              listType:          listType,
              isRecurring:       isRecurring || false,
              recurringFrom:     isRecurring ? (recurringFrom || null) : null,
              recurringUntil:    isRecurring ? (recurringUntil || null) : null,
              recurringPriority: isRecurring ? recurringPriority : null,
              recurringDays:     isRecurring ? recurringDays : [],
            });
            showFeedback('저장되었습니다!');
            if (onRegister) onRegister();
            else resetForm();
          }
        });
      }

      // ---------- reset (trash) ----------
      var resetBtn = container.querySelector('#si-reset-btn');
      if (resetBtn) {
        resetBtn.addEventListener('click', function () { resetForm(); });
      }
    }

    // ----------------------------------------------------------------
    render();

    var unsubSettings = App.store.subscribe(function () {
      if (!userPickedColor) {
        var newDefault = getDefaultColor();
        if (newDefault !== colorIndex) {
          colorIndex = newDefault;
          updateColorPicker(colorIndex);
        }
      }
    });

    return function cleanup() {
      if (savedFbTimer) clearTimeout(savedFbTimer);
      if (warnTimer) clearTimeout(warnTimer);
      if (unsubSettings) unsubSettings();
      App.components.DatePicker.close();
    };
  }

  function escHtml(str) {
    return (str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  // 'YYYY-MM-DD' → 'YYYY.MM.DD'
  function toDisplayDate(s) {
    if (!s || s.length < 10) return s || '';
    return s.slice(0, 4) + '.' + s.slice(5, 7) + '.' + s.slice(8, 10);
  }
  // 'YYYY.MM.DD' → 'YYYY-MM-DD'
  function fromDisplayDate(s) {
    if (!s || !/^\d{4}\.\d{2}\.\d{2}$/.test(s)) return '';
    return s.slice(0, 4) + '-' + s.slice(5, 7) + '-' + s.slice(8, 10);
  }
  // 자동 포맷: 숫자 입력 → YYYY.MM.DD
  function formatRecurringInput(el) {
    var raw = el.value.replace(/[^0-9]/g, '').slice(0, 8);
    var out = '';
    for (var i = 0; i < raw.length; i++) {
      if (i === 4 || i === 6) out += '.';
      out += raw[i];
    }
    el.value = out;
  }

  return { init: init };
})();
