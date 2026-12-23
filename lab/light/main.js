/* The Light Was On. For now: two places to look at. */
import { T } from './paper.js';
import { forest, house } from './places.js';
const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.outputColorSpace = 'srgb-linear';
document.querySelector('#stage').append(renderer.domElement);
const cam = new T.PerspectiveCamera(40, 1, 0.1, 120);
export function still(name) {
  const p = name === 'house' ? house() : forest(), { at, to, fov } = p.cam; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.fov = fov; cam.position.set(...at); cam.lookAt(...to); cam.updateProjectionMatrix();
  p.st.light(...p.w.lamp); renderer.render(p.st.scene, cam); return renderer.info.render;
}
window.__light = { still }; still(new URLSearchParams(location.search).get('at') || 'forest'); document.body.classList.add('ready');
