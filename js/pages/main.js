window.App = window.App || {};
window.App.pages = window.App.pages || {};

window.App.pages.Main = (function () {
  var cleanups = [];

  function mount(container) {
    container.innerHTML =
      '<div class="page">' +
        '<div id="main-si"></div>' +
        '<div class="section-gap"></div>' +
        '<div id="main-dl"></div>' +
        '<div class="section-gap"></div>' +
        '<div id="main-wc"></div>' +
      '</div>';

    cleanups.push(
      App.components.ScheduleInput.init('main-si', {
        showToggle:      true,
        showDraftBanner: true,
      })
    );

    cleanups.push(
      App.components.DailyList.init('main-dl', {
        onEdit: function (schedule) {
          App.components.ScheduleModal.openEdit(schedule);
        },
      })
    );

    cleanups.push(
      App.components.WeeklyCalendar.init('main-wc', {
        onDateClick: function (dateStr) {
          App.components.DayModal.open(dateStr);
        },
      })
    );
  }

  function unmount() {
    cleanups.forEach(function (fn) { fn && fn(); });
    cleanups = [];
  }

  return { mount: mount, unmount: unmount };
})();
