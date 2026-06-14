window.App = window.App || {};
window.App.components = window.App.components || {};

window.App.components.ScheduleModal = (function () {
  var _cleanup = null;

  function _openModal(title, siOpts) {
    var mc = document.getElementById('modal-container');
    if (!mc) return;

    mc.innerHTML =
      '<div class="modal-overlay" id="modal-overlay">' +
        '<div class="modal-sheet" id="modal-sheet">' +
          '<div class="modal-handle-row">' +
            '<div class="modal-handle"></div>' +
            '<button class="modal-close-btn" id="modal-close-btn">&#10005;</button>' +
          '</div>' +
          '<p class="modal-title">' + title + '</p>' +
          '<div id="modal-si"></div>' +
        '</div>' +
      '</div>';

    var siCleanup = App.components.ScheduleInput.init('modal-si', siOpts);

    var overlay  = document.getElementById('modal-overlay');
    var closeBtn = document.getElementById('modal-close-btn');
    var sheet    = document.getElementById('modal-sheet');

    function onOverlayClick(e) {
      if (e.target === overlay) close();
    }

    overlay.addEventListener('click', onOverlayClick);
    closeBtn.addEventListener('click', close);
    sheet.addEventListener('click', function (e) { e.stopPropagation(); });

    _cleanup = function () {
      siCleanup && siCleanup();
      overlay.removeEventListener('click', onOverlayClick);
    };
  }

  function open(initialDate) {
    _openModal('일정 추가', {
      showToggle:      false,
      showDraftBanner: false,
      initialDate:     initialDate,
      onRegister:      function () { close(); },
    });
  }

  function openEdit(schedule) {
    _openModal('일정 수정', {
      showToggle:       false,
      showDraftBanner:  false,
      initialSchedule:  schedule,
      onRegister:       function () { close(); },
    });
  }

  function close() {
    if (_cleanup) { _cleanup(); _cleanup = null; }
    var mc = document.getElementById('modal-container');
    if (mc) mc.innerHTML = '';
  }

  return { open: open, openEdit: openEdit, close: close };
})();
