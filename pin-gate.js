import {SUPABASE_URL as URL, SUPABASE_KEY as KEY} from './config.js';
export const KEEP = 'jt_device_sessions';
export function readDevices(local) {
 try { const v = JSON.parse(local.getItem(KEEP) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
export function forgetStation(local, station) {
 const devices = readDevices(local);
 if (station in devices) { delete devices[station]; local.setItem(KEEP, JSON.stringify(devices)); }
}
export function installMirror(proto, session, local, skip = new Set()) {
 const nativeSet = proto.setItem, nativeRemove = proto.removeItem;
 proto.setItem = function (key, value) {
  nativeSet.call(this, key, value);
  if (this !== session || key !== 'jt_session') return;
  const station = session.getItem('jt_station');
  if (!station || skip.has(station)) return;
  try {
   const parsed = JSON.parse(value);
   if (!parsed || !parsed.refresh_token) return;
   const devices = readDevices(local);
   devices[station] = {refresh_token: parsed.refresh_token, name: session.getItem('jt_name') || station, saved_at: Date.now()};
   nativeSet.call(local, KEEP, JSON.stringify(devices));
  } catch {}
 };
 proto.removeItem = function (key) {
  nativeRemove.call(this, key);
  if (this === session && key === 'jt_session') { const station = session.getItem('jt_station'); if (station) forgetStation(local, station); }
 };
}
export function shouldReload(session, now = Date.now()) {
 const last = Number(session.getItem('jt_login_reload') || 0);
 if (now - last < 10000) return false;
 session.setItem('jt_login_reload', String(now));
 return true;
}
export async function quickSignIn({station, local, session, fetchFn = fetch, url = URL, key = KEY}) {
 const saved = readDevices(local)[station];
 if (!saved || !saved.refresh_token) throw Object.assign(new Error('No saved sign-in.'), {code: 'expired'});
 let response;
 try {
  response = await fetchFn(url + '/auth/v1/token?grant_type=refresh_token', {method: 'POST', headers: {apikey: key, 'Content-Type': 'application/json'}, body: JSON.stringify({refresh_token: saved.refresh_token})});
 } catch { throw Object.assign(new Error('Could not reach the server. Try again.'), {code: 'network'}); }
 let next = null;
 try { next = await response.json(); } catch {}
 if (!response.ok || !next || !next.access_token) {
  if (response.status >= 500) throw Object.assign(new Error('The server is busy. Try again.'), {code: 'network'});
  throw Object.assign(new Error('Saved sign-in expired.'), {code: 'expired'});
 }
 next.expires_at = next.expires_at || Math.floor(Date.now() / 1000) + (next.expires_in || 3600);
 session.setItem('jt_station', station);
 session.setItem('jt_name', saved.name || station);
 session.setItem('jt_session', JSON.stringify(next));
 return {name: saved.name || station};
}
if (typeof document !== 'undefined' && document.getElementById('pinForm')) {
 const $ = id => document.getElementById(id);
 const stations = [...document.querySelectorAll('#stations button')];
 const forgetful = new Set(stations.filter(b => b.dataset.remember === 'no').map(b => b.dataset.user));
 installMirror(Storage.prototype, sessionStorage, localStorage, forgetful);
 let username = '';
 const label = () => { const saved = readDevices(localStorage); stations.forEach(b => { b.textContent = b.dataset.user + (saved[b.dataset.user] && !forgetful.has(b.dataset.user) ? ' \u00b7 tap to sign in' : ''); }); };
 const open = async name => { $('pinScreen').classList.add('hidden'); $('pinStatus').className = ''; $('pinStatus').textContent = 'Welcome, ' + name; await import('./app.js'); };
 const note = (text, bad = false) => { $('pinStatus').className = bad ? 'error' : ''; $('pinStatus').textContent = text; };
 label();
 stations.forEach(b => b.onclick = async () => {
  username = b.dataset.user;
  stations.forEach(x => x.classList.toggle('active', x === b));
  if (forgetful.has(username) || !readDevices(localStorage)[username]) { note('PIN for ' + username); $('pin').focus(); return; }
  note('Signing in ' + username + '...');
  try { const who = await quickSignIn({station: username, local: localStorage, session: sessionStorage}); await open(who.name); }
  catch (err) {
   if (err.code === 'expired') { forgetStation(localStorage, username); label(); note('Saved sign-in expired. Enter the PIN for ' + username + '.', true); $('pin').focus(); }
   else note(err.message, true);
  }
 });
 $('pinForm').onsubmit = async e => {
  e.preventDefault();
  const button = e.submitter;
  if (!username) { note('Choose your station first.', true); return; }
  button.disabled = true; note('Signing in...');
  try {
   const r = await fetch(URL + '/functions/v1/staff-pin-login', {method: 'POST', headers: {apikey: KEY, 'Content-Type': 'application/json'}, body: JSON.stringify({username, pin: $('pin').value})});
   const v = await r.json();
   if (!r.ok || !v.session) throw Error(v.error || 'Invalid username or PIN.');
   sessionStorage.setItem('jt_station', username);
   sessionStorage.setItem('jt_name', v.employee.display_name);
   sessionStorage.setItem('jt_session', JSON.stringify(v.session));
   await open(v.employee.display_name);
  } catch (err) { note(err.message, true); }
  finally { button.disabled = false; $('pin').value = ''; }
 };
 if (sessionStorage.getItem('jt_session')) {
  $('pinScreen').classList.add('hidden');
  import('./app.js').catch(err => { $('pinScreen').classList.remove('hidden'); note('Unable to restore the rental app: ' + err.message, true); });
 }
 const appBox = $('app');
 if (appBox) new MutationObserver(() => { if ($('loginForm') && shouldReload(sessionStorage)) location.reload(); }).observe(appBox, {childList: true, subtree: true});
}
