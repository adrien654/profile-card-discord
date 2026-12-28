// Runs inside /sp-player, a small same-origin frame of the card. Spotify's official iFrame API needs
// 'unsafe-eval', so it lives here (no user data, its own CSP) instead of on the card page.
// The card sends { type: 'sp-play', uri } after a click. One controller only: a new click replaces the
// current track (it never adds a second player), and the track starts from 0:00.
let api = null;
let ctrl = null;
let creating = false;
let loaded = '';   // URI currently loaded in the controller
let wanted = '';   // URI asked by the visitor, kept until its sound is really running
let current = '';  // URI of the last sound heard
let before = '';   // URI that was playing when the last click came
let played = false;  // the loaded track has already been played: start it again from 0:00
let stopped = false; // Stop was pressed: nothing may play until the next click
let timer = 0;
let tries = 0;
const parentOrigin = location.origin;
const tell = (msg) => parent.postMessage(msg, parentOrigin);

// One load at a time: Spotify loses its way when tracks are loaded over each other. 'ready' fires once it is loaded.
let loading = 0; // time of the load under way
const busy = () => loading && Date.now() - loading < 4000;
function load(uri) { loaded = uri; played = false; loading = Date.now(); ctrl.loadUri(uri, false, 0); }
function onReady() { loading = 0; start(); }
function start() {
  if (!ctrl || !wanted || busy()) return; // the latest click is served when the load under way ends
  if (loaded !== wanted) load(wanted);
  else if (played && ctrl.playFromStart) ctrl.playFromStart();
  else ctrl.play();
}
// If Spotify drops a "play", ask again until the sound runs.
function watch() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (!wanted) return;
    if (++tries > 3) { tell({ type: 'sp-lost' }); return; } // still silent: the card starts again with a new frame
    start();
    watch();
  }, 3000);
}
function onUpdate(d) {
  const uri = d.playingURI || ''; const running = !d.isPaused && d.position > 0;
  if (stopped && !d.isPaused) { ctrl.pause(); return; }
  if (wanted) {
    if (uri && uri === before && uri !== wanted) return; // last words of the previous track
    if (running) { wanted = ''; played = true; clearTimeout(timer); } else if (d.isBuffering) watch(); // slow connection: leave it time
  }
  if (running) current = uri;
  tell({ type: 'sp-state', paused: !!d.isPaused, position: d.position || 0, duration: d.duration || 0 });
}

// Builds the controller with a track loaded but not playing, so the first click starts quickly.
function create(uri) {
  if (!api || creating || ctrl) return;
  creating = true;
  loaded = uri; loading = Date.now();
  api.createController(document.getElementById('host'), { uri, width: '100%', height: 80 }, (c) => {
    ctrl = c;
    c.addListener('ready', onReady);
    c.addListener('playback_update', (e) => onUpdate(e.data));
  });
}

function play(uri) {
  wanted = uri; before = current; stopped = false; tries = 0;
  if (ctrl) start(); else create(uri); // the latest click is played once the controller is ready
  watch();
}
// The card says which track is about to be chosen (mouse over it) while nothing plays.
function preload(uri) {
  if (!ctrl) create(uri); else if (!wanted && loaded !== uri && !busy()) load(uri);
}

window.onSpotifyIframeApiReady = (a) => {
  api = a;
  tell({ type: 'sp-ready' });
  if (wanted) play(wanted);
};
window.addEventListener('message', (e) => {
  if (e.origin !== parentOrigin || e.source !== parent) return;
  const track = /^spotify:track:[A-Za-z0-9]{22}$/.test(e.data?.uri);
  if (e.data?.type === 'sp-preload' && track) preload(e.data.uri);
  if (e.data?.type === 'sp-play' && track) play(e.data.uri);
  if (e.data?.type === 'sp-pause') ctrl?.pause();
  if (e.data?.type === 'sp-resume') ctrl?.resume();
  if (e.data?.type === 'sp-stop') { wanted = ''; stopped = true; clearTimeout(timer); if (!busy()) ctrl?.pause(); } // while loading there is nothing to pause yet
});
const s = document.createElement('script');
s.src = 'https://open.spotify.com/embed/iframe-api/v1';
s.async = true;
s.onerror = () => tell({ type: 'sp-error' });
document.head.append(s);
