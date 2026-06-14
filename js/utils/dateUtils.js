window.App = window.App || {};

window.App.dateUtils = (function () {
  var DAY_LABELS     = ['월', '화', '수', '목', '금', '토', '일'];  // 월요일 시작 (주간 캘린더용)
  var DAY_LABELS_SUN = ['일', '월', '화', '수', '목', '금', '토']; // 일요일 시작 (월간 캘린더용)
  var DAY_LABELS_FULL = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

  function toDateString(date) {
    var y = date.getFullYear();
    var m = String(date.getMonth() + 1).padStart(2, '0');
    var d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function todayString() {
    return toDateString(new Date());
  }

  function getWeekDays(refDate) {
    var d = new Date(refDate);
    var day = d.getDay(); // 0=Sun
    var offset = (day + 6) % 7; // 0=Mon
    d.setDate(d.getDate() - offset);
    d.setHours(0, 0, 0, 0);
    var days = [];
    for (var i = 0; i < 7; i++) {
      var n = new Date(d);
      n.setDate(d.getDate() + i);
      days.push(n);
    }
    return days;
  }

  function getMonthGridDays(year, month) {
    var firstDay = new Date(year, month, 1);
    var lastDay = new Date(year, month + 1, 0);

    // offset to Monday
    var startOffset = (firstDay.getDay() + 6) % 7;
    var gridStart = new Date(year, month, 1 - startOffset);

    // offset to Sunday
    var endOffset = (7 - lastDay.getDay()) % 7;
    var gridEnd = new Date(year, month + 1, endOffset);

    var days = [];
    var cur = new Date(gridStart);
    while (cur <= gridEnd) {
      days.push(new Date(cur));
      cur.setDate(cur.getDate() + 1);
    }
    return days;
  }

  function getMonthGridDaysSun(year, month) {
    var firstDay = new Date(year, month, 1);
    var lastDay  = new Date(year, month + 1, 0);
    var startOffset = firstDay.getDay();               // 0=일, 1=월, ...
    var gridStart   = new Date(year, month, 1 - startOffset);
    var endOffset = (6 - lastDay.getDay() + 7) % 7;
    var gridEnd   = new Date(lastDay);
    gridEnd.setDate(gridEnd.getDate() + endOffset);
    var days = [], cur = new Date(gridStart);
    while (cur <= gridEnd) { days.push(new Date(cur)); cur.setDate(cur.getDate() + 1); }
    return days;
  }

  function isScheduleOnDate(schedule, dateStr) {
    return dateStr >= schedule.startDate && dateStr <= schedule.endDate;
  }

  function isVisibleInDailyList(schedule, now) {
    var todayStr = toDateString(now);
    if (schedule.startTime) {
      if (todayStr !== schedule.startDate) return false;
      // disappear at endTime if set, otherwise at startTime
      var disappearTime = schedule.endTime || schedule.startTime;
      var parts = disappearTime.split(':');
      var h = parseInt(parts[0], 10);
      var mn = parseInt(parts[1], 10);
      var disappearAt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, mn, 0, 0);
      var nowFloor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes(), 0, 0);
      return nowFloor < disappearAt;
    }
    return todayStr >= schedule.startDate && todayStr <= schedule.endDate;
  }

  function formatTime12h(hhmm) {
    if (!hhmm) return '';
    var parts = hhmm.split(':');
    var h = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    var suffix = h >= 12 ? 'pm' : 'am';
    var h12 = h % 12 || 12;
    return m === 0 ? (h12 + suffix) : (h12 + ':' + String(m).padStart(2, '0') + suffix);
  }

  function formatKoreanDate(date) {
    return (date.getMonth() + 1) + '월 ' + date.getDate() + '일 ' + DAY_LABELS_FULL[date.getDay()];
  }

  function formatKoreanMonth(year, month) {
    return year + '년 ' + (month + 1) + '월';
  }

  return {
    DAY_LABELS:          DAY_LABELS,
    DAY_LABELS_SUN:      DAY_LABELS_SUN,
    toDateString:        toDateString,
    todayString:         todayString,
    getWeekDays:         getWeekDays,
    getMonthGridDays:    getMonthGridDays,
    getMonthGridDaysSun: getMonthGridDaysSun,
    isScheduleOnDate:    isScheduleOnDate,
    isVisibleInDailyList: isVisibleInDailyList,
    formatTime12h:       formatTime12h,
    formatKoreanDate:    formatKoreanDate,
    formatKoreanMonth:   formatKoreanMonth,
  };
})();
