import './util.js';   // waits for the fonts before anything draws text

/* ================= profile ================= */
export const COLORS = ['#ff8fab', '#8cc8f0', '#8fd8b2', '#ffd27a', '#b9a8ff', '#f6a07a', '#ffffff'];
export const HAIRS = ['#4a2f3a', '#2f2a33', '#7a5236', '#c98a4b', '#8a6aa8'];
const store = {
  get() { try { return JSON.parse(localStorage.getItem('yh3d_profile') || 'null'); } catch (e) { return null; } },
  set(v) { try { localStorage.setItem('yh3d_profile', JSON.stringify(v)); } catch (e) {} }
};
export const profile = Object.assign({ nick: '익명의연애러', color: COLORS[0], hair: HAIRS[0], count: 0 }, store.get() || {});
export const levelOf = c => Math.floor(c / 5);
export const save = () => store.set(profile);

