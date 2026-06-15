window.App = window.App || {};

window.App.holidayUtils = (function () {
  // 양력 고정 공휴일 (MM-DD)
  var SOLAR = {
    '01-01': '신정',
    '03-01': '삼일절',
    '05-01': '근로자의 날',
    '05-05': '어린이날',
    '06-06': '현충일',
    '08-15': '광복절',
    '10-03': '개천절',
    '10-09': '한글날',
    '12-25': '성탄절',
  };

  function addDay(dateStr) {
    var p = dateStr.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    d.setDate(d.getDate() + 1);
    var y = d.getFullYear(), m = d.getMonth() + 1, dd = d.getDate();
    return y + '-' + (m < 10 ? '0' + m : m) + '-' + (dd < 10 ? '0' + dd : dd);
  }

  // 음력 공휴일 판정
  function lunarHoliday(lunar) {
    if (!lunar || lunar.isLeap) return null;
    var m = lunar.month, d = lunar.day;
    if (m === 1 && d === 1) return '설날';
    if (m === 1 && d === 2) return '설날 연휴';
    if (m === 4 && d === 8) return '부처님오신날';
    if (m === 8 && d === 14) return '추석 연휴';
    if (m === 8 && d === 15) return '추석';
    if (m === 8 && d === 16) return '추석 연휴';
    return null;
  }

  function getHoliday(dateStr) {
    // 양력 고정
    var mmdd = dateStr.slice(5);
    if (SOLAR[mmdd]) return SOLAR[mmdd];

    if (!App.lunarUtils) return null;
    var lunar = App.lunarUtils.getLunarDate(dateStr);

    // 설날 전날: 다음 날이 음력 1/1이면
    var tomorrowLunar = App.lunarUtils.getLunarDate(addDay(dateStr));
    if (tomorrowLunar && tomorrowLunar.month === 1 && tomorrowLunar.day === 1 && !tomorrowLunar.isLeap) {
      return '설날 연휴';
    }

    return lunarHoliday(lunar);
  }

  return { getHoliday: getHoliday };
})();
