window.App = window.App || {};
window.App.components = window.App.components || {};

window.App.components.NotificationToast = (function () {
  function init() {
    window.addEventListener('app-notify', function (e) {
      show(e.detail.title, e.detail.body);
    });
  }

  function show(title, body) {
    var container = document.getElementById('toast-container');
    if (!container) return;

    var toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML =
      '<div class="toast-title">' + escHtml(title) + '</div>' +
      '<div class="toast-body">' + escHtml(body) + '</div>';

    container.appendChild(toast);

    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity .3s';
      setTimeout(function () { toast.remove(); }, 350);
    }, 5000);
  }

  function escHtml(str) {
    return (str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  return { init: init, show: show };
})();
