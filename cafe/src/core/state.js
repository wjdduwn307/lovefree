// values several modules read *and* change (an imported binding can't be reassigned, so they live here)
export const G = {
  floorNo: 1,
  talkIdx: 1,
  screen: 'menu',
  role: null,
  seated: null,
  transitioning: false,
  waitToken: 0,
  chatSession: 0,
  myReplies: 0,
  jumpV: 0,
  camPitch: undefined,
  camYaw: 0,
  camZoom: 0.85,
  menuSpin: 0,
  menuDragged: false,
};
