window.App = window.App || {};
window.App.pages = window.App.pages || {};

window.App.pages.Settings = (function () {
  var cu = App.colorUtils;
  var unsub = null;
  var newKwColor = 0;
  var themeExpanded = false;

  function mount(container) {
    render(container);
    unsub = App.store.subscribe(function () { render(container); });
  }

  function unmount() {
    if (unsub) { unsub(); unsub = null; }
  }

  function render(container) {
    var settings = App.store.getState().settings;
    container.innerHTML =
      '<div class="page">' +
        '<p class="page-title">설정</p>' +
        renderThemeSection(settings) +
        renderDefaultColorSection(settings) +
        renderSomedaySection(settings) +
        renderKeywordSection(settings) +
      '</div>';

    attachListeners(container, settings);
  }

  var COLOR_THEMES = [
    { key: 'pink', label: 'Pink', swatchCls: 'theme-color-swatch--pink' },
  ];

  function renderThemeSection(settings) {
    var isColorTheme = COLOR_THEMES.some(function (t) { return t.key === settings.theme; });
    var expandCls = themeExpanded ? ' theme-expand-btn--active' : '';

    var colorSectionHtml = '';
    if (themeExpanded) {
      colorSectionHtml = '<div class="theme-color-section">' +
        COLOR_THEMES.map(function (t) {
          var isOn = settings.theme === t.key;
          return '<div class="theme-color-item">' +
            '<span class="theme-color-swatch ' + t.swatchCls + '"></span>' +
            '<span class="theme-color-label">' + t.label + '</span>' +
            '<button class="app-toggle' + (isOn ? ' on' : '') + '" data-color-theme="' + t.key + '"></button>' +
          '</div>';
        }).join('') +
      '</div>';
    }

    return '<div class="settings-section">' +
      '<div class="settings-section-title">' +
        '<span>Thema</span>' +
        '<button class="theme-expand-btn' + expandCls + '" id="theme-expand-btn"></button>' +
      '</div>' +
      '<div class="settings-body">' +
        '<div class="theme-toggle">' +
          '<button class="theme-btn' + (settings.theme === 'light' ? ' theme-btn--active' : '') + '" data-theme="light">White</button>' +
          '<button class="theme-btn' + (settings.theme === 'dark' ? ' theme-btn--active' : '') + '" data-theme="dark">Dark</button>' +
        '</div>' +
        colorSectionHtml +
      '</div>' +
    '</div>';
  }

  function renderDefaultColorSection(settings) {
    var currentDefault = typeof settings.defaultColorIndex === 'number' ? settings.defaultColorIndex : 4;
    var colorBtns = cu.PALETTE.map(function (c, i) {
      var active = i === currentDefault ? ' kw-color-btn--active' : '';
      return '<button class="kw-color-btn color-swatch-' + i + active + '" data-dci="' + i + '" title="' + c.name + '"></button>';
    }).join('');

    return '<div class="settings-section">' +
      '<div class="settings-section-title">기본 중요도 색상</div>' +
      '<div class="settings-body">' +
        '<div class="keyword-color-select" id="default-color-select">' + colorBtns + '</div>' +
        '<p style="font-size:.78rem;color:var(--text3);margin-top:8px">' +
          '일정 추가 시 기본으로 선택되는 색상입니다. 현재: <strong style="color:' + cu.hex(currentDefault, settings.pastelMode) + '">' + cu.PALETTE[currentDefault].name + '</strong>' +
        '</p>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:10px">' +
          '<span style="font-size:.9rem;color:var(--text2)">파스텔 톤</span>' +
          '<button class="app-toggle' + (settings.pastelMode ? ' on' : '') + '" id="pastel-toggle"></button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function renderSomedaySection(settings) {
    var cur = settings.somedayExpireDays || 7;
    return '<div class="settings-section">' +
      '<div class="settings-section-title">Someday List 삭제 기간</div>' +
      '<div class="settings-body">' +
        '<div class="theme-toggle">' +
          '<button class="theme-btn' + (cur === 3 ? ' theme-btn--active' : '') + '" data-expire="3">3일</button>' +
          '<button class="theme-btn' + (cur === 7 ? ' theme-btn--active' : '') + '" data-expire="7">7일</button>' +
        '</div>' +
        '<p style="font-size:.78rem;color:var(--text3);margin-top:8px">' +
          '완료 처리 후 해당 기간이 지나면 자동으로 삭제됩니다.' +
        '</p>' +
      '</div>' +
    '</div>';
  }

  function renderKeywordSection(settings) {
    var mappings = settings.keywordMappings || [];

    var listHtml = mappings.length === 0
      ? '<div class="keyword-empty">등록된 키워드가 없습니다</div>'
      : mappings.map(function (m, idx) {
          return '<div class="keyword-item">' +
            '<span class="keyword-dot" style="background:' + cu.hex(m.colorIndex, settings.pastelMode) + '"></span>' +
            '<span class="keyword-text">' + escHtml(m.keyword) + '</span>' +
            '<span class="keyword-color-name">' + cu.PALETTE[m.colorIndex].name + '</span>' +
            '<button class="btn btn--sm btn--danger" data-del-kw="' + idx + '">삭제</button>' +
          '</div>';
        }).join('');

    var colorBtns = cu.PALETTE.map(function (c, i) {
      var active = i === newKwColor ? ' kw-color-btn--active' : '';
      return '<button class="kw-color-btn color-swatch-' + i + active + '" data-kci="' + i + '" title="' + c.name + '"></button>';
    }).join('');

    return '<div class="settings-section">' +
      '<div class="settings-section-title">키워드 &ndash; 색상 연동</div>' +
      '<div class="settings-body">' +
        '<div id="kw-list">' + listHtml + '</div>' +
        '<div class="keyword-add-form" style="margin-top:14px">' +
          '<input type="text" class="form-input" id="kw-input" placeholder="키워드 입력 (예: 과제)">' +
          '<div class="keyword-color-select" id="kw-color-select">' + colorBtns + '</div>' +
          '<button class="btn btn--primary" id="kw-add-btn">추가</button>' +
        '</div>' +
        '<div class="settings-toggle-row" style="margin-top:14px">' +
          '<div class="settings-toggle-header">' +
            '<span style="font-size:.9rem;color:var(--text2)">메모 키워드 색상 연동</span>' +
            '<button class="app-toggle' + (settings.memoKeywordColor ? ' on' : '') + '" id="memo-kw-toggle"></button>' +
          '</div>' +
          '<p class="settings-toggle-desc">일정 제목에 키워드가 포함되면 색상이 자동으로 설정됩니다.</p>' +
        '</div>' +
        '<div class="settings-toggle-row">' +
          '<div class="settings-toggle-header">' +
            '<span style="font-size:.9rem;color:var(--text2)">키워드 삭제 시 색상 초기화</span>' +
            '<button class="app-toggle' + (settings.keywordResetOnDelete ? ' on' : '') + '" id="kw-reset-toggle"></button>' +
          '</div>' +
          '<p class="settings-toggle-desc">키워드 삭제 시 해당 키워드로 지정된 일정의 색상을 기본값으로 되돌립니다.</p>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function attachListeners(container, settings) {
    // default color
    var defaultColorSelect = document.getElementById('default-color-select');
    if (defaultColorSelect) {
      defaultColorSelect.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-dci]');
        if (!btn) return;
        var dci = parseInt(btn.dataset.dci, 10);
        var oldDefault = typeof settings.defaultColorIndex === 'number' ? settings.defaultColorIndex : 4;
        App.store.setState({ settings: Object.assign({}, settings, { defaultColorIndex: dci }) });

        // 색상 교체: 구 기본→null(새 기본으로 렌더링), 새 기본색 명시 항목→구 기본색
        if (oldDefault !== dci) {
          var sched = App.store.getState().schedules;
          var needsUpdate = sched.some(function (s) {
            return s.colorIndex === oldDefault || s.colorIndex === dci;
          });
          if (needsUpdate) {
            App.store.setState({
              schedules: sched.map(function (s) {
                if (s.colorIndex === oldDefault) return Object.assign({}, s, { colorIndex: null });
                if (s.colorIndex === dci)        return Object.assign({}, s, { colorIndex: oldDefault });
                return s;
              })
            });
          }
        }
      });
    }

    // someday expire days
    container.querySelectorAll('[data-expire]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var days = parseInt(this.dataset.expire, 10);
        var newSettings = Object.assign({}, settings, { somedayExpireDays: days });
        App.store.setState({ settings: newSettings });
      });
    });

    // theme expand button
    var expandBtn = container.querySelector('#theme-expand-btn');
    if (expandBtn) {
      expandBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        themeExpanded = !themeExpanded;
        render(container);
      });
    }

    // base theme (light / dark)
    container.querySelectorAll('[data-theme]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var newSettings = Object.assign({}, settings, { theme: this.dataset.theme });
        App.store.setState({ settings: newSettings });
      });
    });

    // color themes (pink, ...)
    container.querySelectorAll('[data-color-theme]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var key = this.dataset.colorTheme;
        var newTheme = settings.theme === key ? 'light' : key;
        App.store.setState({ settings: Object.assign({}, settings, { theme: newTheme }) });
      });
    });

    // delete keyword
    container.querySelectorAll('[data-del-kw]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(this.dataset.delKw, 10);
        var mapping = settings.keywordMappings[idx];
        var mappings = settings.keywordMappings.filter(function (_, i) { return i !== idx; });
        App.store.setState({ settings: Object.assign({}, settings, { keywordMappings: mappings }) });

        if (settings.keywordResetOnDelete && mapping) {
          var kw = mapping.keyword.toLowerCase();
          var ci = mapping.colorIndex;
          var schedules = App.store.getState().schedules;
          var changed = schedules.some(function (s) {
            return s.colorIndex === ci && s.title && s.title.toLowerCase().indexOf(kw) !== -1;
          });
          if (changed) {
            App.store.setState({
              schedules: schedules.map(function (s) {
                return (s.colorIndex === ci && s.title && s.title.toLowerCase().indexOf(kw) !== -1)
                  ? Object.assign({}, s, { colorIndex: null })
                  : s;
              })
            });
          }
        }
      });
    });

    // keyword color picker
    var kwColorSelect = document.getElementById('kw-color-select');
    if (kwColorSelect) {
      kwColorSelect.addEventListener('click', function (e) {
        var btn = e.target.closest('.kw-color-btn');
        if (!btn) return;
        newKwColor = parseInt(btn.dataset.kci, 10);
        kwColorSelect.querySelectorAll('.kw-color-btn').forEach(function (b) {
          b.classList.toggle('kw-color-btn--active', parseInt(b.dataset.kci, 10) === newKwColor);
        });
      });
    }

    // pastel mode toggle
    var pastelToggle = document.getElementById('pastel-toggle');
    if (pastelToggle) {
      pastelToggle.addEventListener('click', function (e) {
        e.stopPropagation();
        App.store.setState({ settings: Object.assign({}, settings, { pastelMode: !settings.pastelMode }) });
      });
    }

    // memo keyword color toggle
    var memoKwToggle = container.querySelector('#memo-kw-toggle');
    if (memoKwToggle) {
      memoKwToggle.addEventListener('click', function (e) {
        e.stopPropagation();
        var newSettings = Object.assign({}, settings, { memoKeywordColor: !settings.memoKeywordColor });
        App.store.setState({ settings: newSettings });
      });
    }

    // keyword reset on delete toggle
    var kwResetToggle = container.querySelector('#kw-reset-toggle');
    if (kwResetToggle) {
      kwResetToggle.addEventListener('click', function (e) {
        e.stopPropagation();
        App.store.setState({ settings: Object.assign({}, settings, { keywordResetOnDelete: !settings.keywordResetOnDelete }) });
      });
    }

    // add keyword
    var addBtn = document.getElementById('kw-add-btn');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        var input = document.getElementById('kw-input');
        var kw = input ? input.value.trim() : '';
        if (!kw) return;
        var mappings = (settings.keywordMappings || []).concat([{ keyword: kw, colorIndex: newKwColor }]);
        var newSettings = Object.assign({}, settings, { keywordMappings: mappings });
        App.store.setState({ settings: newSettings });
        newKwColor = 0;
      });
    }
  }

  function escHtml(str) {
    return (str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  return { mount: mount, unmount: unmount };
})();
