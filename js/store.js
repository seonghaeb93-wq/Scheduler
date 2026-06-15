window.App = window.App || {};

window.App.store = (function () {
  var st = App.storage;
  var du = App.dateUtils;

  var state = {
    schedules: st.loadSchedules(),
    draft:     st.loadDraft(),
    settings:  st.loadSettings(),
    memo:      st.loadMemo(),
  };

  var listeners = [];

  function getState() { return state; }

  function notify() {
    for (var i = 0; i < listeners.length; i++) { listeners[i](state); }
  }

  function setState(updates) {
    state = Object.assign({}, state, updates);
    if ('schedules' in updates) st.saveSchedules(state.schedules);
    if ('settings'  in updates) st.saveSettings(state.settings);
    if ('memo'      in updates) st.saveMemo(state.memo);
    if ('draft'     in updates) {
      if (state.draft) st.saveDraft(state.draft);
      else st.clearDraft();
    }
    applyTheme();
    notify();
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.settings.theme;
  }

  function subscribe(fn) {
    listeners.push(fn);
    return function () {
      var idx = listeners.indexOf(fn);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  }

  function addSchedule(data) {
    var schedule = {
      id: (typeof crypto !== 'undefined' && crypto.randomUUID)
            ? crypto.randomUUID()
            : Date.now().toString(36) + Math.random().toString(36).slice(2),
      title:        data.title,
      startDate:    data.startDate,
      endDate:      data.endDate,
      startTime:    data.startTime || null,
      endTime:      data.endTime || null,
      colorIndex:       'colorIndex' in data ? data.colorIndex : null,
      memo:             data.memo || null,
      listType:         data.listType || 'todo',
      completedAt:      null,
      somedayOrder:     Date.now(),
      createdAt:        new Date().toISOString(),
      isRecurring:       data.isRecurring       || false,
      recurringFrom:     data.recurringFrom     || null,
      recurringUntil:    data.recurringUntil    || null,
      recurringPriority: data.recurringPriority  || null,
      recurringDays:     data.recurringDays     || [],
    };
    setState({ schedules: state.schedules.concat([schedule]) });
  }

  function deleteSchedule(id) {
    setState({ schedules: state.schedules.filter(function (s) { return s.id !== id; }) });
  }

  function updateSchedule(id, data) {
    setState({
      schedules: state.schedules.map(function (s) {
        if (s.id !== id) return s;
        return Object.assign({}, s, {
          title:        data.title,
          startDate:    data.startDate,
          endDate:      data.endDate,
          startTime:    data.startTime || null,
          endTime:      data.endTime   || null,
          colorIndex:       'colorIndex'       in data ? data.colorIndex       : s.colorIndex,
          memo:             'memo'             in data ? (data.memo || null)   : s.memo,
          listType:         'listType'         in data ? data.listType         : s.listType,
          completedAt:      'completedAt'      in data ? data.completedAt      : s.completedAt,
          somedayOrder:     'somedayOrder'     in data ? data.somedayOrder     : s.somedayOrder,
          isRecurring:       'isRecurring'       in data ? data.isRecurring       : s.isRecurring,
          recurringFrom:     'recurringFrom'     in data ? data.recurringFrom     : s.recurringFrom,
          recurringUntil:    'recurringUntil'    in data ? data.recurringUntil    : s.recurringUntil,
          recurringPriority: 'recurringPriority' in data ? data.recurringPriority : s.recurringPriority,
          recurringDays:     'recurringDays'     in data ? data.recurringDays     : s.recurringDays,
        });
      }),
    });
  }

  function completeTodo(id) {
    setState({
      schedules: state.schedules.map(function (s) {
        return s.id === id ? Object.assign({}, s, { todoCompleted: true }) : s;
      }),
    });
  }

  function completeSomday(id) {
    setState({
      schedules: state.schedules.map(function (s) {
        return s.id === id ? Object.assign({}, s, { completedAt: du.todayString() }) : s;
      }),
    });
  }

  function undoCompleteSomday(id) {
    setState({
      schedules: state.schedules.map(function (s) {
        return s.id === id ? Object.assign({}, s, { completedAt: null }) : s;
      }),
    });
  }

  function setSomedayOrder(orderedIds) {
    setState({
      schedules: state.schedules.map(function (s) {
        var idx = orderedIds.indexOf(s.id);
        return idx !== -1 ? Object.assign({}, s, { somedayOrder: idx }) : s;
      }),
    });
  }

  function purgeExpiredSomday() {
    var days = (state.settings && state.settings.somedayExpireDays) || 7;
    function addDays(dateStr, n) {
      var d = new Date(dateStr + 'T00:00:00');
      d.setDate(d.getDate() + n);
      return du.toDateString(d);
    }
    var today = du.todayString();
    var next = state.schedules.filter(function (s) {
      if (!s.completedAt) return true;
      return today < addDays(s.completedAt, days);
    });
    if (next.length < state.schedules.length) setState({ schedules: next });
  }

  applyTheme();

  return {
    getState:            getState,
    setState:            setState,
    subscribe:           subscribe,
    addSchedule:         addSchedule,
    deleteSchedule:      deleteSchedule,
    updateSchedule:      updateSchedule,
    completeTodo:        completeTodo,
    completeSomday:      completeSomday,
    undoCompleteSomday:  undoCompleteSomday,
    setSomedayOrder:     setSomedayOrder,
    purgeExpiredSomday:  purgeExpiredSomday,
  };
})();
