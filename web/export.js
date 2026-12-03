export function saveMatch(result) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'rink-match.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
