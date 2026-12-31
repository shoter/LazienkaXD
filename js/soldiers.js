// Moulded plastic army men, built from primitives.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../vendor/addons/RoundedBoxGeometry.js';
import { TEAMS } from './teams.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const merge = l => mergeGeometries(l.map(g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); n.clearGroups(); return n; }));
function limb(a, b, r) { const d = b.clone().sub(a), g = new THREE.CapsuleGeometry(r, d.length(), 4, 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(.5); g.translate(m.x, m.y, m.z); return g; }
function rod(a, b, r) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(.5); g.translate(m.x, m.y, m.z); return g; }
function bx(x, y, z, w, h, l, r = .02) { const g = new RoundedBoxGeometry(w, h, l, 2, r); g.translate(x, y, z); return g; }
function sph(x, y, z, r, sx = 1, sy = 1, sz = 1, cut) { const g = cut ? new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2) : new THREE.SphereGeometry(r, 16, 12); g.scale(sx, sy, sz); g.translate(x, y, z); return g; }

function upper(kind) {
  const l = [];
  const t = new THREE.CapsuleGeometry(.2, .28, 5, 14); t.scale(1.08, 1, .78); t.translate(0, .3, 0); l.push(t);
  const belt = new THREE.CylinderGeometry(.215, .215, .075, 16); belt.scale(1.02, 1, .82); belt.translate(0, .06, 0); l.push(belt);
  for (const x of [-.15, .15]) l.push(bx(x, .06, .16, .1, .11, .07));
  l.push(bx(.0, .36, -.22, .28, .3, .14, .04), rod(V(-.17, .55, -.22), V(.17, .55, -.22), .055), sph(-.2, .02, -.12, .075));
  for (const x of [-.12, .12]) l.push(limb(V(x, .5, .12), V(x * .9, .1, .165), .022));
  l.push(rod(V(0, .52, 0), V(0, .68, 0), .07), sph(0, .74, .01, .125, .95, 1.1, 1), sph(0, .72, .135, .026));
  l.push(sph(0, .775, 0, .18, 1, .92, 1.14, true)); const brim = new THREE.CylinderGeometry(.187, .2, .03, 20); brim.scale(1, 1, 1.16); brim.translate(0, .775, .005); l.push(brim);
  let hr = V(-.09, .33, .24), hl = V(.0, .36, .56), er = V(-.35, .27, .02), el = V(.27, .22, .3);
  if (kind === 'bazooka') { hr = V(-.2, .5, .22); hl = V(-.12, .52, .5); er = V(-.38, .3, .14); el = V(.2, .3, .34); }
  l.push(limb(V(-.24, .5, 0), er, .072), limb(er, hr, .06), sph(hr.x, hr.y, hr.z, .065), limb(V(.24, .5, 0), el, .072), limb(el, hl, .06), sph(hl.x, hl.y, hl.z, .065));
  const gx = -.06, y = .42;
  if (kind === 'bazooka') { l.push(rod(V(-.2, .64, -.6), V(-.2, .64, .95), .075), rod(V(-.2, .64, .95), V(-.2, .64, 1.02), .1), rod(V(-.2, .64, -.66), V(-.2, .64, -.6), .1), bx(-.2, .54, .22, .04, .14, .06), bx(-.2, .54, .5, .04, .14, .05)); }
  else {
    l.push(bx(gx, y - .03, .02, .05, .13, .28), bx(gx, y, .3, .06, .1, .34), bx(gx, y - .1, .2, .04, .12, .06));
    const end = kind === 'sniper' ? 1.25 : 1.0;
    l.push(rod(V(gx, y + .01, .4), V(gx, y + .01, end), kind === 'mg' ? .032 : .02), bx(gx, y, .56, .055, .075, .26));
    if (kind === 'mg') { l.push(rod(V(gx - .05, y - .1, .34), V(gx + .06, y - .1, .34), .09), rod(V(gx, y, .9), V(gx - .09, y - .2, .95), .014), rod(V(gx, y, .9), V(gx + .09, y - .2, .95), .014)); }
    else l.push(bx(gx, y - .11, .36, .035, .16, .07));
    if (kind === 'sniper') l.push(rod(V(gx, y + .1, .15), V(gx, y + .1, .45), .03)); else l.push(bx(gx, y + .05, end - .06, .015, .05, .02, .005));
  }
  return merge(l);
}
function leg() { return merge([limb(V(0, -.03, 0), V(0, -.4, .035), .098), limb(V(0, -.4, .035), V(0, -.72, -.01), .075), bx(0, -.785, .05, .135, .13, .29, .045)]); }

/** All levels share these, so taking a level down must leave them alone. */
export function keep(o) { o.userData.keep = true; return o; }
const geo = {}; let legGeo;
const mats = TEAMS.map(t => new THREE.MeshPhysicalMaterial({ color: t.plastic, roughness: .42, clearcoat: .25, clearcoatRoughness: .4 })).map(keep);

export function makeSoldier(team, kind) {
  legGeo ||= keep(leg()); geo[kind] ||= keep(upper(kind));
  const root = new THREE.Group(), body = new THREE.Group(), up = new THREE.Mesh(geo[kind], mats[team]);
  up.position.y = .85; body.add(up); const legs = [-1, 1].map(s => { const m = new THREE.Mesh(legGeo, mats[team]); m.position.set(s * .115, .85, 0); body.add(m); return m; });
  root.add(body); root.traverse(o => { o.castShadow = o.receiveShadow = true; });
  return { root, body, up, legs, setKind(k) { up.geometry = geo[k] ||= keep(upper(k)); } };
}
