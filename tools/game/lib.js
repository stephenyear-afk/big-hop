// Helpers the game tests inject into the page as window.T. They drive the game through its debug hooks (window.__bh):
// G.manual stops the game's own clock, sim(dt) advances the physics, input.bot holds the controls.
// Bots steer with {wx, wz}, a direction on the ground, so a turning camera never changes what they press.
window.T = (() => {
  const B = window.__bh, DT = 1 / 120;
  const T = {B, DT};
  // advance n physics steps; cam = also run the camera each step (it normally runs once per screen frame)
  T.step = (n, cam) => { for (let i = 0; i < n; i++) { B.sim(DT); if (cam) B.updateCamera(DT, B.G.state === 'playing'); } };
  // step until fn() is true; returns the seconds it took, or -1 if it never happened within maxS
  T.until = (fn, maxS, cam) => { const n = Math.round(maxS * 120); for (let i = 0; i <= n; i++) { if (fn()) return i * DT; T.step(1, cam); } return -1; };
  // a fresh island, the clock in the test's hands, every enemy switched on and at home
  T.fresh = () => {
    B.startGame(); B.G.manual = true; B.G.invincible = false; B.G.slow = 1;
    B.input.bot = {wx: 0, wz: 0}; B.input.botJump = B.input.botDodge = false;
    B.setEnemiesOff(false); B.resetGame(); B.G.state = 'playing';
  };
  // keep only these enemies
  T.only = (...keep) => B.setEnemiesOff(true, B.ENEMIES.filter(e => !keep.includes(e)));
  T.put = (x, y, z) => {
    const P = B.P; P.pos.set(x, y, z); P.vel.set(0, 0, 0); P.safe.set(x, Math.max(0, y), z);
    P.grounded = false; P.jumps = 0; P.coyote = 0.1; P.dodgeT = 0; P.dodgeCD = 0; P.invT = 0; P.stunT = 0; P.iframeT = 0;
    T.step(2);
  };
  // press a button for one step (extra can hold the stick for that step only)
  T.press = (key, extra) => { const prev = B.input.bot; B.input.bot = Object.assign({}, prev, {[key]: true}, extra || {}); T.step(1); B.input.bot = Object.assign({}, prev, {[key]: false}); };
  T.move = (wx, wz) => { B.input.bot = Object.assign({}, B.input.bot, {wx, wz}); };
  T.kind = k => B.ENEMIES.filter(e => e.kind === k);
  // place the bunny d metres from enemy e, in the direction it faces (or along angle a)
  T.near = (e, d, a) => { const ang = a === undefined ? e.face : a; T.put(e.x + Math.sin(ang) * d, e.y, e.z + Math.cos(ang) * d); };
  return T;
})();
