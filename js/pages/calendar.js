window.App = window.App || {};
window.App.pages = window.App.pages || {};

window.App.pages.Calendar = (function () {
  var cleanups = [];

  function mount(container) {
    container.innerHTML =
      '<div class="page calendar-page">' +
        '<p class="page-title">캘린더</p>' +
        '<div class="card" style="overflow:hidden">' +
          '<div id="cal-monthly"></div>' +
        '</div>' +
      '</div>';

    cleanups.push(
      App.components.MonthlyCalendar.init('cal-monthly', {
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
