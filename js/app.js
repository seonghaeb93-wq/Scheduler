(function () {
  var pages = {
    '#/':         App.pages.Main,
    '#/dday':     App.pages.Dday,
    '#/calendar': App.pages.Calendar,
    '#/memo':     App.pages.Memo,
    '#/settings': App.pages.Settings,
  };

  // Each page gets its own div inside #page-container; mounted once, hidden/shown on nav.
  var pageContainers = {};  // hash -> div element
  var mountedPages   = {};  // hash -> true once page.mount() has run

  var schedulesRef = { current: App.store.getState().schedules };

  function applyAccentColor(settings) {
    var cu = App.colorUtils;
    var idx = (settings && typeof settings.defaultColorIndex === 'number') ? settings.defaultColorIndex : 4;
    var isPastel = !!(settings && settings.pastelMode);
    var color = cu.hex(idx, isPastel);
    var colorNormal = cu.hex(idx, false);
    var r = parseInt(color.slice(1, 3), 16);
    var g = parseInt(color.slice(3, 5), 16);
    var b = parseInt(color.slice(5, 7), 16);
    var root = document.documentElement;
    root.style.setProperty('--accent', color);
    root.style.setProperty('--accent-hover', colorNormal);
    root.style.setProperty('--accent-light', 'rgba(' + r + ',' + g + ',' + b + ',0.15)');
  }

  App.store.subscribe(function (state) {
    schedulesRef.current = state.schedules;
    document.body.classList.toggle('pastel-mode', !!(state.settings && state.settings.pastelMode));
    applyAccentColor(state.settings);
  });

  function getHash() {
    return location.hash || '#/';
  }

  function navigate() {
    var hash = getHash();
    var page = pages[hash] || pages['#/'];
    if (!page) return;

    var root = document.getElementById('page-container');
    if (!root) return;

    // Close any floating UI so it doesn't linger when switching pages
    if (App.components.DayModal)      App.components.DayModal.close();
    if (App.components.ScheduleModal) App.components.ScheduleModal.close();
    if (App.components.DatePicker)    App.components.DatePicker.close();

    // Hide every mounted page div
    Object.keys(pageContainers).forEach(function (h) {
      pageContainers[h].style.display = 'none';
    });

    // Create a dedicated sub-div for this page on first visit
    if (!pageContainers[hash]) {
      var div = document.createElement('div');
      root.appendChild(div);
      pageContainers[hash] = div;
    }

    // Mount once; subsequent visits just un-hide the existing DOM
    if (!mountedPages[hash] && page.mount) {
      page.mount(pageContainers[hash]);
      mountedPages[hash] = true;
    }

    // Show current page
    pageContainers[hash].style.display = '';

    App.components.NavBar.render();
  }

  function init() {
    var _initSettings = App.store.getState().settings;
    document.body.classList.toggle('pastel-mode', !!(_initSettings && _initSettings.pastelMode));
    applyAccentColor(_initSettings);

    App.components.NavBar.init();
    App.components.NotificationToast.init();

    App.notificationUtils.requestPermission();
    App.notificationUtils.checkAndNotify(schedulesRef.current);
    setInterval(function () {
      App.notificationUtils.checkAndNotify(schedulesRef.current);
    }, 60000);

    window.addEventListener('hashchange', navigate);

    if (!location.hash || location.hash === '') {
      history.replaceState(null, '', '#/');
    }
    navigate();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
