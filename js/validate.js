// Client-side validation mirroring the limits in http-monitor.yaml.
// Each function returns an object of { fieldName: message }; empty means valid.
const INT = /^\d+$/;
const inRange = (v, min, max) => INT.test(v) && Number(v) >= min && Number(v) <= max;

export function validateCredentials(username, password) {
  const errors = {};
  if (!/^[A-Za-z0-9_]{3,32}$/.test(username)) {
    errors.username = 'نام کاربری باید ۳ تا ۳۲ نویسه و فقط شامل حروف انگلیسی، رقم و _ باشد.';
  }
  if (password.length < 8 || password.length > 64) {
    errors.password = 'گذرواژه باید بین ۸ تا ۶۴ نویسه باشد.';
  }
  return errors;
}

export function validateUrlValue(value) {
  if (!/^https?:\/\//.test(value)) return 'آدرس باید با http:// یا https:// شروع شود.';
  if (value.length > 2048) return 'آدرس نباید بیش از ۲۰۴۸ نویسه باشد.';
  try { new URL(value); } catch { return 'آدرس واردشده معتبر نیست.'; }
  return '';
}

export function validateSettings(interval, threshold) {
  const errors = {};
  if (!inRange(interval, 30, 300)) errors.interval = 'بازه پایش باید عددی صحیح بین ۳۰ تا ۳۰۰ ثانیه باشد.';
  if (!inRange(threshold, 0, 100)) errors.threshold = 'آستانه خطا باید عددی صحیح بین ۰ تا ۱۰۰ باشد.';
  return errors;
}
