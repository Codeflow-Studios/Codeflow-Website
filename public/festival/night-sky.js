import { festivalLights } from './ground-light.js';

export function addNightSky(THREE, scene) {
  const { dark, purple, pink } = festivalLights;
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    uniforms: {
      midnight: { value: new THREE.Color(dark) },
      violet: { value: new THREE.Color(purple) },
      rose: { value: new THREE.Color(pink) },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        // Follow the view so the sky stays outside the world at every camera height.
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      uniform vec3 midnight, violet, rose;
      varying vec3 direction;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
          mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
      }
      void main() {
        vec3 ray = normalize(direction);
        float horizon = exp(-abs(ray.y) * 5.);
        float cityLight = .25 + .75 * max(0., ray.z);
        vec3 sky = mix(midnight, violet, .15 + .54 * horizon);
        sky = mix(sky, rose, horizon * cityLight * .073);

        vec2 wind = ray.xz * vec2(6., 12.) + ray.y * vec2(3.9, 17.);
        float clouds = noise(wind) * .64 + noise(wind * 2.16 + 7.) * .26 + noise(wind * 4.12) * .10;
        float wisps = smoothstep(.49, .76, clouds) * smoothstep(.01, .10, ray.y) * (1. - smoothstep(.24, .65, ray.y));
        sky += (violet * .53 + rose * .10) * wisps;

        vec2 starGrid = vec2(atan(ray.x, ray.z), asin(clamp(ray.y, -1., 1.))) * 98.;
        vec2 cell = floor(starGrid);
        float chance = hash(cell);
        vec2 star = fract(starGrid) - vec2(.22 + hash(cell + 17.) * .56, .22 + hash(cell + 31.) * .56);
        float edge = min(.19, length(fwidth(starGrid)) * .37);
        float starlight = (1. - smoothstep(.035, .085 + edge, length(star))) * step(.972, chance);
        sky += vec3(.51, .49, .73) * starlight * smoothstep(.025, .19, ray.y) * (1. - wisps);

        float moon = distance(ray, normalize(vec3(-.09, .372, .92)));
        sky += (violet + vec3(.026, .035, .065)) * .62 * (1. - smoothstep(.018, .105, moon));
        vec3 moonlight = mix(vec3(.63, .57, .81), vec3(.83, .78, .96), noise(ray.xz * 250.));
        sky = mix(sky, moonlight, 1. - smoothstep(.016, .018, moon));
        sky = mix(mix(midnight, violet, .29), sky, smoothstep(-.075, .018, ray.y));
        gl_FragColor = vec4(sky, 1.);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), material);
  sky.name = 'Skumic night sky';
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
}
