/* Factory module: limit — soft period limit counter (localStorage).
   Period configurable per product: 'month' (default, batch 17/18), 'week', 'day', or 'once'.
   Local-only and resettable by clearing storage, so UIs use "up to ~N" wording.
   Standard interface: MODULE.init(ctx) attaches ctx.limit and returns the api. */
export const MODULE = {
  id: 'limit',
  title: 'Limit',
  order: 60,
  async init(ctx) {
    const api = makeLimit(ctx.config.limit);
    ctx.limit = api;
    return api;
  },
  render(el) {
    const api = el.__api;
    const label = api.periodLabel();
    el.innerHTML = '<div class="panel narrow"><h2>Limits</h2><p class="muted small">Free plan: ' + label + ' (soft limit). Manual features are unlimited.</p></div>';
  }
};

export function makeLimit(config) {
  const cfg = config || {};
  const PREFIX = cfg.prefix || 'factory_ai_';
  const MAX = cfg.max || 20;
  const PERIOD = cfg.period || 'month';
  function periodKey() {
    const d = new Date();
    if (PERIOD === 'week') {
      const onejan = new Date(d.getFullYear(), 0, 1);
      const week = Math.ceil(((d - onejan) / 86400000 + onejan.getDay() + 1) / 7);
      return d.getFullYear() + '-w' + String(week).padStart(2, '0');
    }
    if (PERIOD === 'day') return d.toISOString().slice(0, 10);
    if (PERIOD === 'once') return 'once';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }
  function getUsage() {
    try { return parseInt(window.localStorage.getItem(PREFIX + periodKey()) || '0', 10) || 0; }
    catch (e) { return 0; }
  }
  function remaining() { return Math.max(0, MAX - getUsage()); }
  function canUse() { return remaining() > 0; }
  function recordUsage() { try { window.localStorage.setItem(PREFIX + periodKey(), String(getUsage() + 1)); } catch (e) {} }
  function reset() { try { window.localStorage.removeItem(PREFIX + periodKey()); } catch (e) {} }
  function periodLabel() {
    if (PERIOD === 'week') return 'up to ' + MAX + ' free uses per week';
    if (PERIOD === 'day') return 'up to ' + MAX + ' free uses per day';
    if (PERIOD === 'once') return '1 free generation (then Pro)';
    return 'up to ' + MAX + ' free uses per month';
  }
  return { max: MAX, period: PERIOD, periodKey, monthKey: periodKey, getUsage, remaining, canUse, recordUsage, reset, periodLabel };
}
