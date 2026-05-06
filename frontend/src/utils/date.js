/**
 * 格式化日期和时间为 UTC+08:00 (Asia/Shanghai)
 * @param {string|Date} date - 输入日期 (通常是 SQLite 的 UTC 字符串)
 * @param {boolean} includeTime - 是否包含时间 (默认 true)
 * @returns {string} - 格式化后的字符串
 */
export const formatDate = (date, includeTime = true) => {
  if (!date) return '-';
  
  let d;
  if (typeof date === 'string') {
    // 处理 SQLite 格式 "YYYY-MM-DD HH:MM:SS" 或 "YYYY-MM-DD"
    // 如果没有 T、Z 或 +，说明是原生数据库字符串，强制识别为 UTC
    if (!date.includes('T') && !date.includes('Z') && !date.includes('+')) {
      // 兼容格式，将空格换成 T 并补上 Z (UTC)
      const utcString = date.replace(' ', 'T') + 'Z';
      d = new Date(utcString);
    } else {
      d = new Date(date);
    }
  } else {
    d = new Date(date);
  }

  if (isNaN(d.getTime())) return '-';

  const options = {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  };

  if (includeTime) {
    options.hour = '2-digit';
    options.minute = '2-digit';
    options.second = '2-digit';
    options.hour12 = false;
  }

  // 强制使用 zh-CN 格式并确保时区正确
  return new Intl.DateTimeFormat('zh-CN', options).format(d).replace(/\//g, '-');
};
