(async () => {
  const list = document.querySelector('#recent-papers');
  const locale = document.documentElement.lang === 'en' ? 'en' : 'pt';
  try {
    const response = await fetch('/publications/publications_' + locale + '.html');
    if (!response.ok) return;
    const source = new DOMParser().parseFromString(await response.text(), 'text/html');
    for (const item of [...source.querySelectorAll('.publications-list li')].slice(0,3)) {
      const row = document.createElement('li');
      const href = item.querySelector('a')?.href;
      const title = document.createElement(href?.startsWith('https://') ? 'a' : 'span');
      if (title.tagName === 'A') title.href = href;
      title.textContent = item.querySelector('strong').textContent;
      row.append(title,' ' + (item.textContent.match(/\(\d{4}\)/)?.[0] || ''));
      list.append(row);
    }
    list.hidden = !list.children.length;
  } catch {
    // The permanent publications link remains available offline.
  }
})();
