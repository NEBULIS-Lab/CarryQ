import * as THREE from "three";

let pending;
export function loadWorkcellSurfaces() {
  if (!pending) {
    const loader = new THREE.TextureLoader();
    pending = Promise.all(["dark_wood", "denim_fabric_06"].map(async asset => {
      const textures = await Promise.all(["color", "normal", "roughness"].map(async channel => {
        const texture = await loader.loadAsync(import.meta.env.BASE_URL + `materials/${asset}_${channel}.webp`);
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
        if (channel === "color") texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
      }));
      return {map:textures[0], normalMap:textures[1], roughnessMap:textures[2]};
    })).then(([floor,mat])=>({floor,mat})).catch(error=>{pending=null;throw error;});
  }
  return pending;
}

export function applyWorkcellSurface(mesh, kind, surfaces) {
  const previousMaterial = mesh.material;
  mesh.geometry = mesh.geometry.clone();
  const positions = mesh.geometry.getAttribute("position");
  const uv = new Float32Array(positions.count * 2);
  const tile = kind === "floor" ? 1.32 : .48;
  for (let i=0;i<positions.count;i++) {
    uv[i*2] = positions.getX(i)/tile;
    uv[i*2+1] = positions.getY(i)/tile;
  }
  mesh.geometry.setAttribute("uv",new THREE.BufferAttribute(uv,2));
  // A matte scanned surface replaces the live scene's mirror shader.
  if (mesh.getRenderTarget) {
    mesh.getRenderTarget().dispose();
    mesh.onBeforeRender = () => {};
  }
  const wood = kind === "floor";
  mesh.material = new THREE.MeshPhysicalMaterial({
    ...surfaces[kind],
    color:kind === "floor" ? new THREE.Color("#c8c1b2") : new THREE.Color("#d9dfeb").multiplyScalar(1.15),
    normalScale:new THREE.Vector2(kind === "floor"?.23:.30,kind === "floor"?.23:.30),
    roughness:kind === "floor"?.88:1,
    specularIntensity: wood ? .12 : .42,
    metalness:0,
  });
  // Reduce fine background detail with viewing distance. The mating edges and
  // other geometry retain the native resolution of each sensor.
  const mapChunk = THREE.ShaderChunk.map_fragment.replace(
    "texture2D( map, vMapUv )",
    "texture2D( map, vMapUv, 2.0 * smoothstep(.45, 1.5, vViewPosition.z) )"
  );
  const finish = wood
    ? `float grain = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722));
       diffuseColor.rgb = vec3(.114,.091,.070) + .90 * grain;`
    : `float weave = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722));
       diffuseColor.rgb = vec3(.14,.175,.19) * (.67 + 12.0 * weave);`;
  mesh.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>", mapChunk + "\n" + finish
    );
  };
  mesh.material.customProgramCacheKey = () => kind;
  mesh.receiveShadow = true;
  previousMaterial.dispose();
}
