window.App = window.App || {};
window.App.pages = window.App.pages || {};

window.App.pages.Memo = (function () {
  var debounceTimers = {};
  var cleanups = [];
  var mounted = false;
  var dragSrcId = null;

  function getDefaultColor() {
    var s = App.store.getState().settings;
    return typeof s.defaultColorIndex === 'number' ? s.defaultColorIndex : 4;
  }

  function isPastel() {
    var s = App.store.getState().settings;
    return !!(s && s.pastelMode);
  }

  function genId() {
    return (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  function getItems() {
    var memo = App.store.getState().memo;
    var items = Array.isArray(memo.items) ? memo.items : [];
    return items.slice().sort(function (a, b) {
      return (a.order || 0) - (b.order || 0);
    });
  }

  function saveItems(items) {
    App.store.setState({ memo: { items: items } });
  }

  function formatSavedAt(iso) {
    if (!iso) return '';
    try {
      var d = new Date(iso);
      var yy = String(d.getFullYear()).slice(2);
      var mm = String(d.getMonth() + 1).padStart(2, '0');
      var dd = String(d.getDate()).padStart(2, '0');
      var hh = String(d.getHours()).padStart(2, '0');
      var mn = String(d.getMinutes()).padStart(2, '0');
      return '저장됨  ' + yy + '.' + mm + '.' + dd + ' ' + hh + ':' + mn;
    } catch (e) { return ''; }
  }

  function autoSave(id, getTitle, getContent, getColor) {
    if (debounceTimers[id]) clearTimeout(debounceTimers[id]);
    debounceTimers[id] = setTimeout(function () {
      var rawItems = App.store.getState().memo;
      var items = Array.isArray(rawItems.items) ? rawItems.items : [];
      var next = items.map(function (x) {
        return x.id === id
          ? Object.assign({}, x, { title: getTitle(), content: getContent(), colorIndex: getColor() })
          : x;
      });
      saveItems(next);
    }, 500);
  }

  function switchToReadMode(id, cardEl, savedSpan, actions, savedAt) {
    var titleInput  = cardEl.querySelector('.memo-card__title');
    var ta          = cardEl.querySelector('.memo-card__textarea');
    var preview     = cardEl.querySelector('.memo-card__preview');
    var colorDot        = cardEl.querySelector('.memo-color-dot');
    var colorPickerWrap = cardEl.querySelector('.memo-color-picker-wrap');
    var colorPicker     = cardEl.querySelector('.memo-color-picker');
    if (titleInput) titleInput.readOnly = true;
    if (ta)         { ta.readOnly = false; ta.style.display = 'none'; }
    if (preview)    { preview.textContent = ta ? ta.value : ''; preview.style.display = ''; }
    if (savedSpan)  savedSpan.textContent = formatSavedAt(savedAt);
    if (colorDot) {
      colorDot.style.background = App.colorUtils.hex(parseInt(cardEl.dataset.colorIndex || '0', 10), isPastel());
      colorDot.style.display = '';
    }
    if (colorPickerWrap) colorPickerWrap.style.display = 'none';
    cardEl.classList.remove('memo-card--editing');

    if (actions) {
      actions.innerHTML = '';
      var editBtn = document.createElement('button');
      editBtn.className = 'btn btn--sm btn--secondary memo-edit-btn';
      editBtn.textContent = '수정';
      editBtn.addEventListener('click', function () {
        switchToEditMode(id, cardEl, savedSpan, actions);
      });
      var delBtn = document.createElement('button');
      delBtn.className = 'btn btn--sm btn--danger memo-del-btn';
      delBtn.textContent = '삭제';
      delBtn.addEventListener('click', function () { handleDelete(id, cardEl); });
      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
    }
  }

  function switchToEditMode(id, cardEl, savedSpan, actions) {
    var titleInput  = cardEl.querySelector('.memo-card__title');
    var ta          = cardEl.querySelector('.memo-card__textarea');
    var preview     = cardEl.querySelector('.memo-card__preview');
    var colorDot        = cardEl.querySelector('.memo-color-dot');
    var colorPickerWrap = cardEl.querySelector('.memo-color-picker-wrap');
    if (titleInput) { titleInput.readOnly = false; }
    if (ta)         { ta.readOnly = false; ta.style.display = ''; }
    if (preview)    { preview.style.display = 'none'; }
    if (colorDot)        colorDot.style.display = 'none';
    if (colorPickerWrap) colorPickerWrap.style.display = '';
    cardEl.classList.add('memo-card--editing');

    var rawItems = App.store.getState().memo;
    var items = Array.isArray(rawItems.items) ? rawItems.items : [];
    var next = items.map(function (x) {
      return x.id === id ? Object.assign({}, x, { editing: true }) : x;
    });
    saveItems(next);

    if (titleInput) titleInput.focus();

    if (actions) {
      actions.innerHTML = '';
      var saveBtn = document.createElement('button');
      saveBtn.className = 'btn btn--sm btn--primary memo-save-btn';
      saveBtn.textContent = '저장';
      saveBtn.addEventListener('click', function () { handleSave(id, cardEl, savedSpan, actions); });
      var delBtn = document.createElement('button');
      delBtn.className = 'btn btn--sm btn--danger memo-del-btn';
      delBtn.textContent = '삭제';
      delBtn.addEventListener('click', function () { handleDelete(id, cardEl); });
      actions.appendChild(saveBtn);
      actions.appendChild(delBtn);
    }
  }

  function handleSave(id, cardEl, savedSpan, actions) {
    var titleInput = cardEl.querySelector('.memo-card__title');
    var ta         = cardEl.querySelector('.memo-card__textarea');
    var title      = titleInput ? titleInput.value.trim() : '';
    var content    = ta ? ta.value.trim() : '';

    if (!title && !content) {
      if (titleInput) {
        titleInput.style.borderBottom = '1px solid var(--danger)';
        setTimeout(function () { titleInput.style.borderBottom = ''; }, 1500);
      }
      return;
    }

    if (!title && content) {
      title = content.split(/\s/)[0];
      if (titleInput) titleInput.value = title;
    }

    var savedAt    = new Date().toISOString();
    var colorIdx   = cardEl.dataset.isManual === 'true'
      ? parseInt(cardEl.dataset.colorIndex || '4', 10)
      : null;

    var rawItems = App.store.getState().memo;
    var items = Array.isArray(rawItems.items) ? rawItems.items : [];
    var next = items.map(function (x) {
      return x.id === id
        ? Object.assign({}, x, { title: title, content: content, savedAt: savedAt, editing: false, colorIndex: colorIdx })
        : x;
    });
    saveItems(next);

    switchToReadMode(id, cardEl, savedSpan, actions, savedAt);
  }

  function handleDelete(id, cardEl) {
    if (debounceTimers[id]) { clearTimeout(debounceTimers[id]); delete debounceTimers[id]; }
    var rawItems = App.store.getState().memo;
    var items = Array.isArray(rawItems.items) ? rawItems.items : [];
    saveItems(items.filter(function (x) { return x.id !== id; }));
    if (cardEl && cardEl.parentNode) cardEl.parentNode.removeChild(cardEl);
  }

  function buildCardEl(item) {
    var cu = App.colorUtils;
    var isManual  = typeof item.colorIndex === 'number';
    var colorIndex = isManual ? item.colorIndex : getDefaultColor();

    var div = document.createElement('div');
    div.className = 'memo-card' + (item.editing ? ' memo-card--editing' : '');
    div.dataset.id = item.id;
    div.dataset.colorIndex = colorIndex;
    div.dataset.isManual   = isManual ? 'true' : 'false';
    div.draggable = true;

    // 제목 행
    var topRow = document.createElement('div');
    topRow.className = 'memo-card__top';

    // 색상 도트 (읽기 모드에서 표시)
    var colorDot = document.createElement('span');
    colorDot.className = 'memo-color-dot';
    colorDot.style.background = cu.hex(colorIndex, isPastel());
    if (item.editing) colorDot.style.display = 'none';

    var titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.className = 'memo-card__title';
    titleInput.placeholder = '제목';
    titleInput.value = item.title || '';
    if (!item.editing) titleInput.readOnly = true;

    topRow.appendChild(colorDot);
    topRow.appendChild(titleInput);

    // 색상 피커 (편집 모드에서 표시)
    var colorPickerWrap = document.createElement('div');
    colorPickerWrap.className = 'memo-color-picker-wrap';
    if (!item.editing) colorPickerWrap.style.display = 'none';

    var colorLabel = document.createElement('label');
    colorLabel.className = 'form-label';
    colorLabel.textContent = '중요도 색상';

    var colorPicker = document.createElement('div');
    colorPicker.className = 'memo-color-picker';
    if (!item.editing) colorPicker.style.display = 'none';

    cu.PALETTE.forEach(function (c, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-btn color-swatch-' + i + (i === colorIndex ? ' color-btn--active' : '');
      btn.dataset.ci = String(i);
      btn.title = c.name;
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        colorIndex = i;
        div.dataset.colorIndex = i;
        div.dataset.isManual   = 'true';
        colorDot.style.background = cu.hex(i, isPastel());
        colorPicker.querySelectorAll('.color-btn').forEach(function (b) {
          b.classList.toggle('color-btn--active', parseInt(b.dataset.ci, 10) === i);
        });
        autoSave(item.id, getTitle, getContent, getColor);
      });
      colorPicker.appendChild(btn);
    });

    colorPickerWrap.appendChild(colorLabel);
    colorPickerWrap.appendChild(colorPicker);

    // 내용 textarea
    var ta = document.createElement('textarea');
    ta.className = 'memo-card__textarea';
    ta.placeholder = '메모를 입력하세요...';
    ta.value = item.content || '';
    if (!item.editing) ta.style.display = 'none';

    // 읽기 모드 미리보기
    var preview = document.createElement('div');
    preview.className = 'memo-card__preview';
    preview.textContent = item.content || '';
    if (item.editing) preview.style.display = 'none';

    // 푸터
    var footer = document.createElement('div');
    footer.className = 'memo-card__footer';

    var savedSpan = document.createElement('span');
    savedSpan.className = 'memo-card__saved';
    savedSpan.textContent = item.savedAt ? formatSavedAt(item.savedAt) : '';

    var actions = document.createElement('div');
    actions.className = 'memo-card__actions';

    var sortHandle = document.createElement('span');
    sortHandle.className = 'drag-sort-handle';
    sortHandle.title = '드래그하여 순서 변경';
    sortHandle.innerHTML =
      '<span class="dsh-arrow">▲</span>' +
      '<span class="dsh-line"></span>' +
      '<span class="dsh-line"></span>' +
      '<span class="dsh-line"></span>' +
      '<span class="dsh-arrow">▼</span>';

    div.appendChild(topRow);
    div.appendChild(colorPickerWrap);
    div.appendChild(ta);
    div.appendChild(preview);
    div.appendChild(sortHandle);
    footer.appendChild(savedSpan);
    footer.appendChild(actions);
    div.appendChild(footer);

    // 버튼 초기 세팅
    if (item.editing) {
      var saveBtn = document.createElement('button');
      saveBtn.className = 'btn btn--sm btn--primary memo-save-btn';
      saveBtn.textContent = '저장';
      saveBtn.addEventListener('click', function () { handleSave(item.id, div, savedSpan, actions); });
      var delBtn = document.createElement('button');
      delBtn.className = 'btn btn--sm btn--danger memo-del-btn';
      delBtn.textContent = '삭제';
      delBtn.addEventListener('click', function () { handleDelete(item.id, div); });
      actions.appendChild(saveBtn);
      actions.appendChild(delBtn);
    } else {
      var editBtn = document.createElement('button');
      editBtn.className = 'btn btn--sm btn--secondary memo-edit-btn';
      editBtn.textContent = '수정';
      editBtn.addEventListener('click', function () { switchToEditMode(item.id, div, savedSpan, actions); });
      var delBtn2 = document.createElement('button');
      delBtn2.className = 'btn btn--sm btn--danger memo-del-btn';
      delBtn2.textContent = '삭제';
      delBtn2.addEventListener('click', function () { handleDelete(item.id, div); });
      actions.appendChild(editBtn);
      actions.appendChild(delBtn2);
    }

    // 게터
    var getTitle   = function () { return titleInput.value; };
    var getContent = function () { return ta.value; };
    var getColor   = function () {
      return div.dataset.isManual === 'true'
        ? parseInt(div.dataset.colorIndex || '4', 10)
        : null;
    };

    titleInput.addEventListener('input', function () {
      var settings = App.store.getState().settings;
      if (settings.memoKeywordColor) {
        var mappings = settings.keywordMappings || [];
        var baseColor = div.dataset.isManual === 'true'
          ? parseInt(div.dataset.colorIndex || '4', 10)
          : getDefaultColor();
        var resolved = cu.resolve(titleInput.value, mappings, baseColor);
        if (resolved !== colorIndex) {
          colorIndex = resolved;
          div.dataset.colorIndex = resolved;
          colorDot.style.background = cu.hex(resolved, isPastel());
          colorPicker.querySelectorAll('.color-btn').forEach(function (b) {
            b.classList.toggle('color-btn--active', parseInt(b.dataset.ci, 10) === resolved);
          });
        }
      }
      autoSave(item.id, getTitle, getContent, getColor);
    });
    ta.addEventListener('input', function () { autoSave(item.id, getTitle, getContent, getColor); });

    // 드래그 이벤트
    div.addEventListener('dragstart', function (e) {
      dragSrcId = item.id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', item.id);
      setTimeout(function () { div.style.opacity = '0.4'; }, 0);
    });
    div.addEventListener('dragend', function () {
      div.style.opacity = '';
    });
    div.addEventListener('dragover', function (e) {
      e.preventDefault();
      var list = div.parentNode;
      if (list) list.querySelectorAll('.memo-card').forEach(function (c) { c.classList.remove('drag-over'); });
      if (item.id !== dragSrcId) div.classList.add('drag-over');
    });
    div.addEventListener('drop', function (e) {
      e.preventDefault();
      if (!dragSrcId || dragSrcId === item.id) return;
      var list = div.parentNode;
      if (!list) return;
      var cards = Array.from(list.querySelectorAll('.memo-card'));
      var ids   = cards.map(function (c) { return c.dataset.id; });
      var srcIdx = ids.indexOf(dragSrcId);
      var tgtIdx = ids.indexOf(item.id);
      if (srcIdx === -1 || tgtIdx === -1) return;
      ids.splice(srcIdx, 1);
      ids.splice(tgtIdx, 0, dragSrcId);

      // store 업데이트
      var rawItems = App.store.getState().memo;
      var storeItems = Array.isArray(rawItems.items) ? rawItems.items : [];
      var next = storeItems.map(function (x) {
        var idx = ids.indexOf(x.id);
        return idx !== -1 ? Object.assign({}, x, { order: idx }) : x;
      });
      saveItems(next);

      // 전체 재구성 (썸데이 방식)
      list.innerHTML = '';
      getItems().forEach(function (itm) {
        list.appendChild(buildCardEl(itm));
      });
    });

    return div;
  }

  function mount(container) {
    if (mounted) return;
    mounted = true;

    var items = getItems(); // 이미 order 기준 정렬됨

    var header = document.createElement('div');
    header.className = 'memo-page-header';
    header.innerHTML =
      '<p class="page-title" style="margin:0">메모</p>' +
      '<button class="memo-add-btn" id="memo-add-btn"></button>';

    var listEl = document.createElement('div');
    listEl.className = 'memo-card-list';
    listEl.id = 'memo-card-list';

    var pageDiv = document.createElement('div');
    pageDiv.className = 'page memo-page';
    pageDiv.appendChild(header);
    pageDiv.appendChild(listEl);
    container.appendChild(pageDiv);

    items.forEach(function (item) {
      listEl.appendChild(buildCardEl(item));
    });

    // 설정의 기본 색상이 바뀌면 수동 선택 안 한 카드를 즉시 업데이트
    var prevDefault = getDefaultColor();
    var unsubSettings = App.store.subscribe(function () {
      var newDefault = getDefaultColor();
      if (newDefault === prevDefault) return;
      prevDefault = newDefault;
      listEl.querySelectorAll('.memo-card[data-is-manual="false"]').forEach(function (card) {
        card.dataset.colorIndex = newDefault;
        var dot    = card.querySelector('.memo-color-dot');
        var picker = card.querySelector('.memo-color-picker');
        if (dot)    dot.style.background = App.colorUtils.hex(newDefault, isPastel());
        if (picker) {
          picker.querySelectorAll('.color-btn').forEach(function (b) {
            b.classList.toggle('color-btn--active', parseInt(b.dataset.ci, 10) === newDefault);
          });
        }
      });
    });
    cleanups.push(unsubSettings);

    header.querySelector('#memo-add-btn').addEventListener('click', function () {
      var now = Date.now();
      var newItem = {
        id: genId(), title: '', content: '',
        savedAt: null, editing: true,
        createdAt: new Date().toISOString(), order: now,
        colorIndex: null,
      };
      var rawItems = App.store.getState().memo;
      var current = Array.isArray(rawItems.items) ? rawItems.items : [];
      saveItems(current.concat([newItem]));
      var cardEl = buildCardEl(newItem);
      listEl.appendChild(cardEl);
      var ti = cardEl.querySelector('.memo-card__title');
      if (ti) ti.focus();
    });

    cleanups.push(function () {
      Object.keys(debounceTimers).forEach(function (k) { clearTimeout(debounceTimers[k]); });
      debounceTimers = {};
    });
  }

  function unmount() {
    cleanups.forEach(function (fn) { fn && fn(); });
    cleanups = [];
    mounted = false;
  }

  return { mount: mount, unmount: unmount };
})();
