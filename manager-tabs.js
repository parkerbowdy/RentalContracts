export function viewFromHash(hash) {
 return hash === '#items' ? 'items' : 'contracts';
}
export function applyView(sections, view) {
 for (const section of sections) {
  const isLog = !!section.querySelector('#logs');
  section.classList.toggle('hidden', view === 'contracts' ? !isLog : isLog);
 }
}
if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
 const app = document.getElementById('app');
 if (app) {
  const bar = document.createElement('div');
  bar.id = 'managerTabs';
  bar.className = 'row no-print hidden';
  const make = (view, text) => {
   const button = document.createElement('button');
   button.type = 'button'; button.dataset.view = view; button.textContent = text;
   button.onclick = () => { location.hash = view === 'items' ? '#items' : '#contracts'; };
   return button;
  };
  bar.append(make('contracts', 'Contracts'), make('items', 'Items and settings'));
  app.before(bar);
  let shown = '';
  const refresh = () => {
   const manager = !!document.getElementById('itemForm');
   const view = manager ? viewFromHash(location.hash) : 'contracts';
   applyView([...app.children].filter(node => node.tagName === 'SECTION'), view);
   bar.classList.toggle('hidden', !manager);
   bar.querySelectorAll('button').forEach(button => {
    const on = button.dataset.view === view;
    button.classList.toggle('alt', !on);
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
   });
   if (shown && shown !== view) window.scrollTo(0, 0);
   shown = view;
  };
  new MutationObserver(refresh).observe(app, {childList: true, subtree: true});
  window.addEventListener('hashchange', refresh);
  refresh();
 }
}
