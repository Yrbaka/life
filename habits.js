// Система привычек. Ступень зависит от числа отметок за всё время, поэтому пропуск её не снижает.
// Мерка у каждой привычки своя: неделя в её обычном ритме (7 отметок для ежедневной, 3 для «три раза в неделю»).
export const perWeek = (x) => (x.period === 'daily' ? 7 : x.period === 'week' ? x.target : x.weekdays.split(',').filter(Boolean).length) || 1;
const STAGES = [[0, 'Начало'], [1, 'Набирает ход'], [4, 'В ритме'], [10, 'Часть жизни']]; // сколько таких недель нужно

export function stage(x, total) {
  const w = perWeek(x), i = STAGES.findLastIndex(([weeks]) => total >= weeks * w), next = STAGES[i + 1];
  return { level: i, name: STAGES[i][1], left: next ? next[0] * w - total : 0, next: next?.[1] };
}
// Время привычки входит в план дня, если она намечена именно на этот день или уже сделана
export const habitMinutes = (x) => (x.auto || (x.period === 'week' && !x.done) ? 0 : x.minutes || 0);
