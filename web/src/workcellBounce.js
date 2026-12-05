import * as THREE from "three";

let pending;
export function loadRoomBounce() {
  pending ??= new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + "materials/laboratory-bounce.webp")
    .then(texture => {
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      return texture;
    })
    .catch(() => { pending = null; return null; });
  return pending;
}

// Bounds match the six diffuse-irradiance receivers in the z-up workcell.
// Inset each UV rectangle by a texel to keep filtering inside its chart.
const charts = [
  "(bouncePosition.xy - vec2(-2.12,-4.5)) / vec2(6.97,7.55)",
  "(bouncePosition.xy - vec2(-.225,-.90)) / vec2(1.24,1.80)",
  "(bouncePosition.yz - vec2(-4.5,-.86)) / vec2(7.55,3.11)",
  "(bouncePosition.xz - vec2(-2.12,-.86)) / vec2(6.97,3.11)",
  "(bouncePosition.yz - vec2(-.65,-.79)) / vec2(2.70,.81)",
  "(bouncePosition.xy - vec2(-2.12,-.68)) / vec2(.65,2.76)",
];

export function applyRoomBounce(material, texture, chart) {
  if (!texture) return;
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => previousKey + "/room/" + chart;
  material.onBeforeCompile = function(shader, renderer) {
    previous.call(this, shader, renderer);
    shader.uniforms.roomBounce = { value:texture };
    shader.vertexShader = "varying vec3 bouncePosition;\n" + shader.vertexShader.replace(
      "#include <project_vertex>", `#include <project_vertex>
      vec4 receiver = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        receiver = instanceMatrix * receiver;
      #endif
      bouncePosition = (modelMatrix * receiver).xyz;`);
    shader.fragmentShader = "uniform sampler2D roomBounce; varying vec3 bouncePosition;\n" + shader.fragmentShader.replace(
      "#include <lights_fragment_end>", `#include <lights_fragment_end>
      vec2 localUV = clamp(${charts[chart]}, .004, .996);
      vec2 atlasUV = (vec2(${chart%3}.0, ${1-Math.floor(chart/3)}.0) + localUV) / vec2(3.0,2.0);
      vec3 lightSample = texture2D(roomBounce, atlasUV).rgb;
      vec3 gain = 1.65 * lightSample * lightSample;
      reflectedLight.indirectDiffuse *= gain;
      reflectedLight.directDiffuse *= mix(vec3(1.0), gain, .50);`);
  };
  material.needsUpdate = true;
}
