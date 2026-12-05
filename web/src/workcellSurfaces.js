import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { BENCH, loadRoomFinishMaps } from "./workcellRoom.js";
import { applyRoomBounce, loadRoomBounce } from "./workcellBounce.js";

let pending;
export function loadBenchFinish() {
  if (!pending) {
    const loader = new THREE.TextureLoader();
    const maps = ["color", "normal", "roughness"].map(async channel => {
      const texture = await loader.loadAsync(import.meta.env.BASE_URL + `materials/dark_wood_${channel}.webp`);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 8;
      if (channel === "color") texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    });
    pending = Promise.all([...maps, loadRoomBounce(), loadRoomFinishMaps()])
      .then(([map, normalMap, roughnessMap, bounce]) => ({map, normalMap, roughnessMap, bounce}))
      .catch(error => {pending=null; throw error;});
  }
  return pending;
}

export function hideCollisionFloor(mesh) {
  if (mesh.getRenderTarget) mesh.getRenderTarget().dispose();
  mesh.onBeforeRender = () => {};
  mesh.material.visible = false;
  mesh.castShadow = false;
}

export function applyBenchTop(mesh, {bounce, ...maps}) {
  const geometry = new RoundedBoxGeometry(BENCH.width, BENCH.length, BENCH.thickness, 2, .003);
  const positions = geometry.getAttribute("position"), normals = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");
  for (let i=0; i<positions.count; i++) {
    const x=positions.getX(i), y=positions.getY(i), z=positions.getZ(i);
    if (Math.abs(normals.getZ(i)) > .5) uv.setXY(i,y/1.6,x/1.1);
    else uv.setXY(i,(Math.abs(normals.getX(i))>.5?y:x)/1.6,z/1.1);
  }
  // The live and recorded table bodies use the original simulation origin.
  geometry.translate(BENCH.x-mesh.position.x,-mesh.position.y,-BENCH.thickness/2-mesh.position.z);
  mesh.geometry.dispose();
  mesh.geometry = geometry;
  mesh.material.dispose();
  mesh.material = new THREE.MeshPhysicalMaterial({
    ...maps, color:"#e7e6e1", normalScale:new THREE.Vector2(.13,.13),
    roughness:.33, metalness:.04, specularIntensity:.12,
  });
  mesh.material.onBeforeCompile = shader => {
    const sample = THREE.ShaderChunk.map_fragment.replace("texture2D( map, vMapUv )",
      "texture2D( map, vMapUv, 2.0 * smoothstep(.45, 1.5, vViewPosition.z) )");
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", sample + `
      float grain = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722));
      diffuseColor.rgb = mix(vec3(.205,.137,.085), vec3(.48,.348,.235), smoothstep(.003,.18,grain));`).replace(
      "#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = .64 + .36 * roughnessFactor;"
    );
  };
  applyRoomBounce(mesh.material, bounce, 1);
  mesh.castShadow = mesh.receiveShadow = true;
}
