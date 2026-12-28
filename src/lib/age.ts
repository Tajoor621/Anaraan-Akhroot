export function ageOn(value: string, now = new Date()) {
  if (!/^\d{4}-\d\d-\d\d$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (
    y < 1900 ||
    date > now ||
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  )
    return null;
  return (
    now.getFullYear() -
    y -
    Number(
      now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d),
    )
  );
}
