// Set the saved theme before the first paint, even on history navigation.
try {
    document.documentElement.dataset.theme = localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';
} catch {
    document.documentElement.dataset.theme = 'light';
}
