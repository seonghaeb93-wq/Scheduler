window.App = window.App || {};

window.App.lunarUtils = (function () {
  function toJD(y, m, d) {
    var a = Math.floor((14 - m) / 12);
    var yy = y + 4800 - a;
    var mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy +
      Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }

  function newMoonJDE(k) {
    var T = k / 1236.85;
    var JDE = 2451550.09766 + 29.530588861 * k
      + 0.00015437 * T * T
      - 0.00000015 * T * T * T;
    var M  = (2.5534   + 29.10535670  * k) % 360 * Math.PI / 180;
    var M2 = (201.5643 + 385.81693528 * k) % 360 * Math.PI / 180;
    var F  = (160.7108 + 390.67050274 * k) % 360 * Math.PI / 180;
    JDE += -0.40720 * Math.sin(M2)
         +  0.17241 * Math.sin(M)
         +  0.01608 * Math.sin(2 * M2)
         +  0.01039 * Math.sin(2 * F)
         +  0.00739 * Math.sin(M2 - M)
         -  0.00514 * Math.sin(M2 + M)
         +  0.00208 * Math.sin(2 * M);
    return JDE;
  }

  // KST(UTC+9) 기준 삭망 정수 율리우스일
  function nmJD(k) {
    return Math.floor(newMoonJDE(k) + 0.5 + 9 / 24);
  }

  // jd에 해당하는 삭망 인덱스 k (nmJD(k) <= jd < nmJD(k+1))
  function findK(jd) {
    var k = Math.round((jd - 2451550.09766 - 0.5 - 9 / 24) / 29.530588861);
    while (nmJD(k) > jd) k--;
    while (nmJD(k + 1) <= jd) k++;
    return k;
  }

  // 음력 1월 1일에 해당하는 양력 날짜 + 윤달 (2018~2040)
  var YEAR_DATA = (function () {
    var raw = [
      [2018,2,16,0],  [2019,2,5,0],   [2020,1,25,4],  [2021,2,12,0],
      [2022,2,1,0],   [2023,1,22,2],  [2024,2,10,0],  [2025,1,29,0],
      [2026,2,17,0],  [2027,2,6,0],   [2028,1,26,5],  [2029,2,13,0],
      [2030,2,3,0],   [2031,1,23,3],  [2032,2,11,0],  [2033,1,31,11],
      [2034,2,19,0],  [2035,2,8,6],   [2036,1,28,0],  [2037,2,15,0],
      [2038,2,4,0],   [2039,1,24,0],  [2040,2,12,0],
    ];
    return raw.map(function (r) {
      return { jd: toJD(r[0], r[1], r[2]), leapMonth: r[3] };
    });
  })();

  function getLunarDate(dateStr) {
    var p = dateStr.split('-');
    var jd = toJD(+p[0], +p[1], +p[2]);

    var yi = -1;
    for (var i = YEAR_DATA.length - 1; i >= 0; i--) {
      if (jd >= YEAR_DATA[i].jd) { yi = i; break; }
    }
    if (yi < 0 || yi >= YEAR_DATA.length - 1) return null;

    var leapMonth = YEAR_DATA[yi].leapMonth;
    var k0 = findK(YEAR_DATA[yi].jd);
    var k  = findK(jd);

    var mOffset = k - k0;
    var day = jd - nmJD(k) + 1;

    var month, isLeap;
    if (leapMonth === 0 || mOffset < leapMonth) {
      month  = mOffset + 1;
      isLeap = false;
    } else if (mOffset === leapMonth) {
      month  = leapMonth;
      isLeap = true;
    } else {
      month  = mOffset;
      isLeap = false;
    }

    return { month: month, day: day, isLeap: isLeap };
  }

  return { getLunarDate: getLunarDate };
})();
