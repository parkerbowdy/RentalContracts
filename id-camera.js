export function fixNote(text) {
 return String(text).replace('Attach the image of the ID just scanned.', 'Take a photo of the ID.').replace('Attach the scanned ID image.', 'Take a photo of the ID.');
}
export function buildConstraints(deviceId) {
 const size = {width: {ideal: 2560}, height: {ideal: 1440}};
 return {audio: false, video: deviceId ? {deviceId: {exact: deviceId}, ...size} : {facingMode: {ideal: 'environment'}, ...size}};
}
export function nextDeviceId(cameras, currentId) {
 if (!cameras.length) return null;
 const index = cameras.findIndex(camera => camera.deviceId === currentId);
 return cameras[(index + 1) % cameras.length].deviceId;
}
export function errorMessage(error) {
 const name = error && error.name;
 if (name === 'NotAllowedError' || name === 'SecurityError') return 'Camera access was blocked. Allow the camera for this site in the browser settings, then try again.';
 if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera was found on this device.';
 if (name === 'NotReadableError') return 'The camera is being used by another app. Close it and try again.';
 if (name === 'NotSupportedError') return 'This browser cannot use the camera here. Open the site in Chrome over HTTPS.';
 return 'The camera could not be started.';
}
export async function cameraSession({getStream, listCameras, ui}) {
 let deviceId = null, stream = null;
 const stop = () => { if (stream) { stream.getTracks().forEach(track => track.stop()); stream = null; } };
 try {
  for (;;) {
   stop();
   try { stream = await getStream(deviceId); }
   catch (error) {
    ui.setMessage(errorMessage(error), true); ui.setCapture(false); ui.showSwitch(false);
    await ui.nextAction();
    return {status: 'error'};
   }
   ui.attach(stream); ui.setCapture(true);
   const cameras = await listCameras();
   ui.showSwitch(cameras.length > 1);
   let again = false;
   while (!again) {
    const action = await ui.nextAction();
    if (action === 'cancel') return {status: 'cancel'};
    if (action === 'switch') {
     const track = stream.getVideoTracks()[0], current = track && track.getSettings ? track.getSettings().deviceId : null;
     deviceId = nextDeviceId(cameras, deviceId || current);
     again = true;
    } else if (action === 'capture') {
     const blob = await ui.grab();
     if (blob) return {status: 'captured', blob};
     ui.setMessage('The camera is not ready yet. Wait a moment and try again.', true);
    }
   }
  }
 } finally { stop(); }
}
export function hideFileOptions(get) {
 const file = get('idFile'), camera = get('idCamera');
 if (!file || !camera) return false;
 for (const input of [file, camera]) { const label = input.closest('label'); if (label) label.classList.add('hidden'); }
 const note = get('idNote');
 if (note) { const next = fixNote(note.textContent); if (next !== note.textContent) note.textContent = next; }
 return true;
}
if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
 const get = id => document.getElementById(id), app = get('app');
 let open = false;
 const getStream = async deviceId => {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('No camera API'), {name: 'NotSupportedError'});
  return navigator.mediaDevices.getUserMedia(buildConstraints(deviceId));
 };
 const listCameras = async () => { try { return (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'videoinput'); } catch { return []; } };
 const give = file => {
  const camera = get('idCamera');
  if (!camera || typeof DataTransfer === 'undefined') return false;
  const transfer = new DataTransfer();
  transfer.items.add(file);
  camera.files = transfer.files;
  camera.dispatchEvent(new Event('change', {bubbles: true}));
  return true;
 };
 const openDialog = async button => {
  if (open) return;
  open = true; button.disabled = true;
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', 'Take a photo of the ID');
  dialog.innerHTML = '<h2>Take a photo of the ID</h2><p data-message>Hold the ID flat, fill the frame and avoid glare. Everything stays on this device until you attach it.</p><video playsinline muted autoplay></video><button type="button" data-capture>Take photo</button><button type="button" class="alt hidden" data-switch>Switch camera</button><button type="button" class="alt" data-cancel>Cancel</button>';
  const video = dialog.querySelector('video'), message = dialog.querySelector('[data-message]'), capture = dialog.querySelector('[data-capture]'), swap = dialog.querySelector('[data-switch]'), cancel = dialog.querySelector('[data-cancel]');
  video.muted = true; video.playsInline = true; video.style.cssText = 'width:100%;max-height:60vh;background:#000;display:block';
  let resolveAction = null;
  const act = name => () => { if (resolveAction) { const resolve = resolveAction; resolveAction = null; resolve(name); } };
  capture.onclick = act('capture'); swap.onclick = act('switch'); cancel.onclick = act('cancel');
  dialog.oncancel = event => { event.preventDefault(); act('cancel')(); };
  const ui = {
   setMessage: (text, bad) => { message.textContent = text; message.className = bad ? 'error' : ''; },
   setCapture: on => { capture.disabled = !on; },
   showSwitch: on => swap.classList.toggle('hidden', !on),
   attach: stream => { video.srcObject = stream; const played = video.play(); if (played && played.catch) played.catch(() => {}); },
   nextAction: () => new Promise(resolve => { resolveAction = resolve; }),
   grab: () => new Promise(resolve => {
    if (!video.videoWidth) { resolve(null); return; }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    canvas.toBlob(resolve, 'image/jpeg', 0.95);
   })
  };
  document.body.append(dialog); dialog.showModal();
  let result = {status: 'error'};
  try { result = await cameraSession({getStream, listCameras, ui}); }
  finally { video.srcObject = null; if (dialog.open) dialog.close(); dialog.remove(); open = false; button.disabled = false; }
  if (result.status === 'captured') {
   const file = new File([result.blob], 'id-photo.jpg', {type: 'image/jpeg'});
   if (!give(file)) { const status = get('status'); if (status) { status.textContent = 'Could not attach the photo. Refresh the page and try again.'; status.className = 'error'; } }
  }
 };
 const install = () => {
  if (!hideFileOptions(get) || get('takeIdPhoto')) return;
  const label = get('idCamera').closest('label');
  if (!label) return;
  const button = document.createElement('button');
  button.type = 'button'; button.id = 'takeIdPhoto'; button.textContent = 'Take a photo of the ID';
  button.onclick = () => openDialog(button);
  label.after(button);
 };
 if (app) { new MutationObserver(install).observe(app, {childList: true, subtree: true, characterData: true}); install(); }
}
