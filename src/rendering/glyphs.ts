import * as THREE from 'three';

/** Shared planar geometry: all glyph vertices lie in local z=0, without wireframe diagonals. */
export function createFlatGlyphs() {
  const disc = new THREE.CircleGeometry(0.27, 32);
  const rectangle = new THREE.PlaneGeometry(0.9, 0.9);
  const arrowhead = new THREE.ShapeGeometry(
    new THREE.Shape([
      new THREE.Vector2(0, 0.13),
      new THREE.Vector2(-0.09, -0.1),
      new THREE.Vector2(0.09, -0.1),
    ]),
  );
  return {
    disc,
    rectangle,
    arrowhead,
    discBorder: new THREE.EdgesGeometry(disc),
    rectangleBorder: new THREE.EdgesGeometry(rectangle),
  };
}
