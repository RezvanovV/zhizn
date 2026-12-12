export const themeOptions = [
  { value: 'system', label: 'Системная' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
] as const;
export type Theme = typeof themeOptions[number]['value'];

const darkMode = window.matchMedia('(prefers-color-scheme: dark)');

export function readTheme(): Theme {
  const saved = localStorage.getItem('zhizn-theme');
  return themeOptions.find(option => option.value === saved)?.value ?? 'system';
}

function renderTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  const dark = theme === 'dark' || (theme === 'system' && darkMode.matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111318' : '#F4F5F7');
}

export function setTheme(theme: Theme) {
  localStorage.setItem('zhizn-theme', theme);
  renderTheme(theme);
}

renderTheme(readTheme());
darkMode.addEventListener('change', () => renderTheme(readTheme()));
