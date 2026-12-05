import * as THREE from "three";

// Only the close external shot uses shallow focus. Distances are in metres.
const stations = [new THREE.Vector3(.48, -.42, .19), new THREE.Vector3(.48, .42, .15)];
const projected = new THREE.Vector3();

export function workcellFocus(camera) {
  const nearest = stations.reduce((a, b) =>
    a.distanceToSquared(camera.position) < b.distanceToSquared(camera.position) ? a : b
  );
  camera.updateMatrixWorld();
  const distance = nearest.distanceTo(camera.position);
  const focus = -projected.copy(nearest).applyMatrix4(camera.matrixWorldInverse).z;
  if (distance >= .71 || focus <= camera.near || focus < .75 * distance) return null;
  return {focus, strength:1 - THREE.MathUtils.smoothstep(distance, .43, .71)};
}

export function createWorkcellLens(renderer) {
  // Render scene radiance into a linear buffer. Apply the viewer's tone mapping
  // once, after the optical blur, just as in the direct sensor rendering path.
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type:THREE.HalfFloatType, samples:Math.min(2, renderer.capabilities.maxSamples),
    depthTexture:new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  });
  const uniforms = {
    photo:{value:target.texture}, depth:{value:target.depthTexture},
    pixel:{value:new THREE.Vector2()}, clip:{value:new THREE.Vector2()},
    focus:{value:0}, radius:{value:0},
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthTest:false, depthWrite:false,
    vertexShader:`varying vec2 coord;
      void main() { coord = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader:`uniform sampler2D photo, depth;
      uniform vec2 pixel, clip;
      uniform float focus, radius;
      varying vec2 coord;
      float distanceAt(vec2 uv) {
        float z = texture2D(depth, uv).x;
        return clip.x * clip.y / (clip.y - z * (clip.y - clip.x));
      }
      void main() {
        float center = distanceAt(coord);
        float blur = min(1., abs(1. - focus / center)) * radius;
        vec3 color = texture2D(photo, coord).rgb;
        float weight = 1.;
        if (blur > .32) {
          for (int i = 0; i < 8; ++i) {
            float a = float(i) * 2.399963;
            vec2 uv = coord + pixel * blur * sqrt((float(i)+.5)/8.) * vec2(cos(a),sin(a));
            float w = smoothstep(-.025, -.003, distanceAt(uv) - center);
            color += w * texture2D(photo, uv).rgb;
            weight += w;
          }
        }
        gl_FragColor = vec4(color / weight, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pass = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  pass.add(quad);
  const screen = new THREE.Camera();
  return {
    render(scene, camera, width, height, optics) {
      const ratio = renderer.getPixelRatio();
      const w = Math.max(1, Math.round(width * ratio));
      const h = Math.max(1, Math.round(height * ratio));
      target.setSize(w, h);
      uniforms.pixel.value.set(1 / w, 1 / h);
      uniforms.clip.value.set(camera.near, camera.far);
      uniforms.focus.value = optics.focus;
      uniforms.radius.value = Math.min(4.5, .0065 * h) * optics.strength;
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      try {
        renderer.clear();
        renderer.render(scene, camera);
      } finally {
        renderer.setRenderTarget(previous);
      }
      renderer.render(pass, screen);
    },
    dispose() { target.dispose(); quad.geometry.dispose(); material.dispose(); },
  };
}
