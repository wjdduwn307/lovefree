

export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const PI = Math.PI;

try {
  await Promise.race([
    Promise.all([document.fonts.load('56px DungGeunMo'), document.fonts.load('20px "Arita Dotum"')]),
    sleep(4000)
  ]);
} catch (e) {}

