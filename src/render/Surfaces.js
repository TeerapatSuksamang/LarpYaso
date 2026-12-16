// World-space heights. River displacement is ±0.041 around its mean.
export const Y = {
  grass: 0, water: 0.06, bank: 0.12, street: 0.15, marking: 0.17, walk: 0.21,
  border: 0.25, mouth: 0.28, ghost: 0.31, frame: 0.35, arrow: 0.39,
};

export const overlayMaterial = {
  transparent: true, depthWrite: false, polygonOffset: true,
  polygonOffsetFactor: -1, polygonOffsetUnits: -1,
};
