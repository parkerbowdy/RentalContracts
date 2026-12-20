export function fixNote(text) {
 return String(text).replace('Attach the image of the ID just scanned.', 'Take a photo of the ID.').replace('Attach the scanned ID image.', 'Take a photo of the ID.');
}
export function apply(get) {
 const file = get('idFile'), camera = get('idCamera');
 if (!file || !camera) return false;
 const fileLabel = file.closest('label');
 if (fileLabel) fileLabel.classList.add('hidden');
 const label = camera.closest('label');
 if (label && label.firstChild && label.firstChild.nodeType === 3 && label.firstChild.textContent !== 'Take a photo of the ID') label.firstChild.textContent = 'Take a photo of the ID';
 const note = get('idNote');
 if (note) { const next = fixNote(note.textContent); if (next !== note.textContent) note.textContent = next; }
 return true;
}
if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
 const get = id => document.getElementById(id), app = get('app');
 if (app) { new MutationObserver(() => apply(get)).observe(app, {childList: true, subtree: true, characterData: true}); apply(get); }
}
