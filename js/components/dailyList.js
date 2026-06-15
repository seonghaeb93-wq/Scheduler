window.App = window.App || {};
window.App.components = window.App.components || {};

window.App.components.DailyList = (function () {
  var du = App.dateUtils;
  var cu = App.colorUtils;

  function init(containerId, opts) {
    var container = document.getElementById(containerId);
    if (!container) return function () {};
    opts = opts || {};

    var tickId = null;
    var unsub  = null;

    // 만료 항목 최초 정리
    App.store.purgeExpiredSomday();

    function render() {
      var now       = new Date();
      var state     = App.store.getState();
      var schedules = state.schedules;
      var defaultColorIndex = (state.settings && typeof state.settings.defaultColorIndex === 'number')
        ? state.settings.defaultColorIndex : 4;
      var isPastel = !!(state.settings && state.settings.pastelMode);

      // --- To-Do List ---
      var today = du.todayString();
      var visible = schedules.filter(function (s) {
        if (s.listType && s.listType !== 'todo') return false;
        if (s.todoCompleted) return false;
        if (s.isRecurring) {
          if (!s.recurringDays || s.recurringDays.length === 0) return false;
          var recStart = s.recurringFrom || s.startDate;
          if (!(today >= recStart && today <= (s.recurringUntil || ''))) return false;
          if (s.recurringDays.length < 7) {
            return s.recurringDays.indexOf(new Date(today + 'T00:00:00').getDay()) !== -1;
          }
          return true;
        }
        return du.isVisibleInDailyList(s, now);
      }).sort(function (a, b) {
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

      var dateLabel = du.formatKoreanDate(now);
      var countHtml = visible.length > 0
        ? '<span class="daily-list-count">' + visible.length + '개</span>'
        : '';

      var todoItemsHtml = '';
      if (visible.length === 0) {
        todoItemsHtml = '<div class="daily-empty">오늘 등록된 일정이 없습니다</div>';
      } else {
        todoItemsHtml = visible.map(function (s) {
          var timeDisplay = '';
          if (s.startTime) {
            var du2 = App.dateUtils;
            timeDisplay = du2.formatTime12h(s.startTime);
            if (s.endTime) timeDisplay += '~' + du2.formatTime12h(s.endTime);
          }
          var timeHtml = timeDisplay
            ? '<span class="daily-item__time">' + timeDisplay + '</span>'
            : '';
          var rangeHtml = (s.startDate !== s.endDate)
            ? '<span class="daily-item__range">~ ' + s.endDate.replace(/-/g, ':') + '</span>'
            : '';
          var recCls = s.isRecurring
            ? (s.recurringPriority === 'normal' ? ' daily-item--recurring-normal' : ' daily-item--recurring-important')
            : '';
          var titleStyle = (s.isRecurring && s.recurringPriority === 'important')
            ? ' style="color:' + cu.resolveHex(s.colorIndex, defaultColorIndex, isPastel) + '"'
            : '';
          var dotColor = (s.isRecurring && s.recurringPriority !== 'important')
            ? 'var(--text3)'
            : cu.resolveHex(s.colorIndex, defaultColorIndex, isPastel);
          return '<div class="daily-item' + recCls + '" data-id="' + s.id + '">' +
            '<span class="daily-item__dot" style="background:' + dotColor + '"></span>' +
            '<div class="daily-item__info">' +
              '<div class="daily-item__title"' + titleStyle + '>' + escHtml(s.title) + '</div>' +
              '<div class="daily-item__meta">' + timeHtml + rangeHtml + '</div>' +
            '</div>' +
            '<div class="daily-item__actions">' +
              (s.memo ? '<button class="daily-item__memo-btn" data-memo-id="' + s.id + '" title="메모 보기">메모</button>' : '') +
              '<button class="daily-item__done" data-done="' + s.id + '" title="완료">&#10003;</button>' +
              '<button class="daily-item__edit" data-edit="' + s.id + '" title="수정">&#9998;</button>' +
              '<button class="daily-item__del"  data-del="'  + s.id + '" title="삭제">&#128465;</button>' +
            '</div>' +
          '</div>';
        }).join('');
      }

      // --- Someday List ---
      var expireDays = (App.store.getState().settings.somedayExpireDays) || 7;
      var somedayAll = schedules.filter(function (s) { return s.listType === 'someday'; });
      var somedayPending = somedayAll.filter(function (s) { return !s.completedAt; })
        .sort(function (a, b) { return (a.somedayOrder || 0) - (b.somedayOrder || 0); });
      var somedayDone = somedayAll.filter(function (s) { return !!s.completedAt; })
        .sort(function (a, b) { return (a.somedayOrder || 0) - (b.somedayOrder || 0); });
      var somedaySorted = somedayPending.concat(somedayDone);

      var somedayItemsHtml = '';
      if (somedaySorted.length === 0) {
        somedayItemsHtml = '<div class="daily-empty">등록된 항목이 없습니다</div>';
      } else {
        somedayItemsHtml = somedaySorted.map(function (s) {
          var isDone = !!s.completedAt;
          var cls = 'someday-item' + (isDone ? ' someday-item--completed' : '');
          var actionsHtml = isDone
            ? '<button class="someday-item__undo" data-undo="' + s.id + '">취소</button>' +
              '<button class="someday-item__del" data-del="' + s.id + '" title="삭제">&#128465;</button>'
            : (s.memo ? '<button class="daily-item__memo-btn someday-memo-btn" data-memo-id="' + s.id + '" title="메모 보기">메모</button>' : '') +
              '<button class="someday-item__done" data-done="' + s.id + '">완료</button>' +
              '<button class="someday-item__edit" data-edit="' + s.id + '" title="수정">&#9998;</button>' +
              '<button class="someday-item__del" data-del="' + s.id + '" title="삭제">&#128465;</button>';
          return '<div class="' + cls + '" draggable="true" data-id="' + s.id + '">' +
            '<div class="someday-item__info">' +
              '<div class="someday-item__title">' + escHtml(s.title) + '</div>' +
              (isDone ? '<div class="someday-delete-notice">' + expireDays + '일 뒤 해당 일정이 삭제 됩니다.</div>' : '') +
            '</div>' +
            '<div class="someday-item__actions">' + actionsHtml + '</div>' +
            '<span class="drag-sort-handle" title="드래그하여 순서 변경">' +
              '<span class="dsh-arrow">▲</span>' +
              '<span class="dsh-line"></span>' +
              '<span class="dsh-line"></span>' +
              '<span class="dsh-line"></span>' +
              '<span class="dsh-arrow">▼</span>' +
            '</span>' +
          '</div>';
        }).join('');
      }

      var settings      = state.settings || {};
      var todoVisible   = settings.todoVisible   !== false;
      var somedayVisible = settings.somedayVisible !== false;

      var todoToggleIcon    = '<button class="app-toggle' + (todoVisible ? ' on' : '') + '" id="dl-todo-toggle"></button>';
      var somedayToggleIcon = '<button class="app-toggle' + (somedayVisible ? ' on' : '') + '" id="dl-someday-toggle"></button>';

      container.innerHTML =
        '<div class="daily-list-wrapper card">' +
          '<div class="daily-list-header">' +
            '<div class="daily-list-title-group">' +
              '<span class="daily-list-label">To-Do List</span>' +
              '<span class="daily-list-date">' + dateLabel + '</span>' +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:8px">' +
              countHtml +
              todoToggleIcon +
            '</div>' +
          '</div>' +
          (todoVisible ? '<div class="daily-list-body">' + todoItemsHtml + '</div>' : '') +
          '<hr class="daily-list-divider">' +
          '<div class="someday-section-header">' +
            '<span class="someday-list-label">Someday List</span>' +
            '<div style="display:flex;align-items:center;gap:8px">' +
              (somedayAll.length > 0 ? '<span class="daily-list-count">' + somedayAll.length + '개</span>' : '') +
              somedayToggleIcon +
            '</div>' +
          '</div>' +
          (somedayVisible ? '<div class="someday-list-body" id="someday-list-body">' + somedayItemsHtml + '</div>' : '') +
        '</div>';

      // --- 섹션 토글 ---
      var todoToggleBtn = container.querySelector('#dl-todo-toggle');
      if (todoToggleBtn) {
        todoToggleBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          var cur = App.store.getState().settings || {};
          var next = Object.assign({}, cur, { todoVisible: cur.todoVisible === false ? true : false });
          App.store.setState({ settings: next });
        });
      }
      var somedayToggleBtn = container.querySelector('#dl-someday-toggle');
      if (somedayToggleBtn) {
        somedayToggleBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          var cur = App.store.getState().settings || {};
          var next = Object.assign({}, cur, { somedayVisible: cur.somedayVisible === false ? true : false });
          App.store.setState({ settings: next });
        });
      }

      // --- To-Do 리스너 ---
      container.querySelectorAll('[data-memo-id]').forEach(function (btn) {
        if (btn.classList.contains('someday-memo-btn')) return; // handled below
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var id = this.dataset.memoId;
          var schedule = App.store.getState().schedules.filter(function (s) { return s.id === id; })[0];
          if (!schedule || !schedule.memo) return;
          var item = this.closest('.daily-item');
          var existing = item.querySelector('.daily-item__memo-box');
          if (existing) {
            existing.remove();
            this.textContent = '메모';
          } else {
            var box = document.createElement('div');
            box.className = 'daily-item__memo-box';
            box.textContent = schedule.memo;
            item.appendChild(box);
            this.textContent = '닫기';
          }
        });
      });

      container.querySelectorAll('.daily-item__done').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          App.store.completeTodo(this.dataset.done);
        });
      });

      container.querySelectorAll('.daily-item [data-edit]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var id = this.dataset.edit;
          var schedule = App.store.getState().schedules.filter(function (s) { return s.id === id; })[0];
          if (schedule && opts.onEdit) opts.onEdit(schedule);
        });
      });

      container.querySelectorAll('.daily-item [data-del]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          App.store.deleteSchedule(this.dataset.del);
        });
      });

      // --- Someday 리스너 ---
      container.querySelectorAll('.someday-item__done').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          App.store.completeSomday(this.dataset.done);
        });
      });

      container.querySelectorAll('.someday-item__undo').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          App.store.undoCompleteSomday(this.dataset.undo);
        });
      });

      container.querySelectorAll('.someday-item__edit').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var id = this.dataset.edit;
          var schedule = App.store.getState().schedules.filter(function (s) { return s.id === id; })[0];
          if (schedule && opts.onEdit) opts.onEdit(schedule);
        });
      });

      container.querySelectorAll('.someday-item [data-del]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          App.store.deleteSchedule(this.dataset.del);
        });
      });

      container.querySelectorAll('.someday-memo-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var id = this.dataset.memoId;
          var schedule = App.store.getState().schedules.filter(function (s) { return s.id === id; })[0];
          if (!schedule || !schedule.memo) return;
          var item = this.closest('.someday-item');
          var existing = item.querySelector('.daily-item__memo-box');
          if (existing) {
            existing.remove();
            this.textContent = '메모';
          } else {
            var box = document.createElement('div');
            box.className = 'daily-item__memo-box';
            box.textContent = schedule.memo;
            item.appendChild(box);
            this.textContent = '닫기';
          }
        });
      });

      // --- Someday 드래그 재정렬 ---
      var dragSrcId = null;
      container.querySelectorAll('.someday-item').forEach(function (el) {
        el.addEventListener('dragstart', function (e) {
          dragSrcId = this.dataset.id;
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', dragSrcId);
          setTimeout(function () { el.style.opacity = '0.4'; }, 0);
        });
        el.addEventListener('dragend', function () {
          this.style.opacity = '';
          container.querySelectorAll('.someday-item').forEach(function (x) {
            x.classList.remove('drag-over');
          });
        });
        el.addEventListener('dragover', function (e) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          container.querySelectorAll('.someday-item').forEach(function (x) {
            x.classList.remove('drag-over');
          });
          if (this.dataset.id !== dragSrcId) this.classList.add('drag-over');
        });
        el.addEventListener('drop', function (e) {
          e.preventDefault();
          var targetId = this.dataset.id;
          if (!dragSrcId || dragSrcId === targetId) return;

          // 현재 DOM 순서로 새 배열 계산
          var items = Array.from(container.querySelectorAll('.someday-item'));
          var ids   = items.map(function (x) { return x.dataset.id; });
          var srcIdx = ids.indexOf(dragSrcId);
          var tgtIdx = ids.indexOf(targetId);
          ids.splice(srcIdx, 1);
          ids.splice(tgtIdx, 0, dragSrcId);
          App.store.setSomedayOrder(ids);
        });
      });
    }

    render();
    unsub = App.store.subscribe(render);

    // 매분 tick: 표시 갱신 + 만료 항목 정리
    var tickInterval = null;
    var tickTimeout = setTimeout(function () {
      tickTimeout = null;
      App.store.purgeExpiredSomday();
      render();
      tickInterval = setInterval(function () {
        App.store.purgeExpiredSomday();
        render();
      }, 60000);
    }, 60000 - (Date.now() % 60000));

    return function cleanup() {
      unsub && unsub();
      if (tickTimeout)  clearTimeout(tickTimeout);
      if (tickInterval) clearInterval(tickInterval);
    };
  }

  function escHtml(str) {
    return (str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  return { init: init };
})();
