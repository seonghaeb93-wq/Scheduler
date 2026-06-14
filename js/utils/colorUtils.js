window.App = window.App || {};

window.App.colorUtils = (function () {
  const PALETTE = [
    { name: '빨강', hex: '#ef4444' },
    { name: '주황', hex: '#f97316' },
    { name: '노랑', hex: '#eab308' },
    { name: '초록', hex: '#22c55e' },
    { name: '파랑', hex: '#3b82f6' },
    { name: '보라', hex: '#a855f7' },
  ];

  const PASTEL = [
    { name: '빨강', hex: '#fca5a5' },
    { name: '주황', hex: '#fdba74' },
    { name: '노랑', hex: '#fde047' },
    { name: '초록', hex: '#86efac' },
    { name: '파랑', hex: '#93c5fd' },
    { name: '보라', hex: '#c4b5fd' },
  ];

  function hex(index, pastel) {
    var p = pastel ? PASTEL : PALETTE;
    return p[index] ? p[index].hex : p[4].hex;
  }

  function resolve(title, mappings, current) {
    var lower = title.toLowerCase();
    for (var i = 0; i < mappings.length; i++) {
      if (lower.includes(mappings[i].keyword.toLowerCase())) {
        return mappings[i].colorIndex;
      }
    }
    return current;
  }

  function resolveHex(colorIndex, defaultIndex, pastel) {
    var idx = typeof colorIndex === 'number' ? colorIndex
            : typeof defaultIndex === 'number' ? defaultIndex : 4;
    var p = pastel ? PASTEL : PALETTE;
    return p[idx] ? p[idx].hex : p[4].hex;
  }

  return { PALETTE: PALETTE, PASTEL: PASTEL, hex: hex, resolve: resolve, resolveHex: resolveHex };
})();
