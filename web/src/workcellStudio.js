import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { addWorkcellRoom, BENCH } from "./workcellRoom.js";

// The capture retains the MJCF material colors, including parts without a geom name.
// Use the same finish definitions before lighting in both renderers.
const finishes = new Map([
  [0xffffff, ["#e4e1da", .31, .025]], [0xf4f6f7, ["#bac0c2", .37, .59]],
  [0x898989, ["#313536", .63, .07]], [0x38c2e5, ["#44869a", .36, .2]],
  [0xf6f6f2, ["#ece8df", .26, .012]], [0xc7cdd1, ["#ededeb", .255, .86]],
  [0xddc78e, ["#c3a56a", .31, .82]], [0x656c6f, ["#222724", .77, 0]],
  [0x848989, ["#474541", .58, 0]], [0x8e908e, ["#494b47", .55, 0]],
  [0xdddedb, ["#a4a196", .54, 0]], [0xdbddda, ["#a49f94", .62, 0]],
  [0x9ba4a8, ["#b8bab8", .48, .74]], [0xe2e3df, ["#c2c2b8", .77, 0]],
  [0xe3e5e2, ["#b6b9b5", .75, 0]], [0xe9e7dd, ["#dedad1", .69, 0]],
  [0xdeded5, ["#cccac0", .73, 0]], [0xaab2b7, ["#bfc3c6", .27, .88]],
]);

// Both viewers provide the measured gripper transform. Use the charger envelope
// in the hand frame to estimate the missing near-field occlusion on the deck.
export function createChargerContact() {
  const worldToHand = {value:new THREE.Matrix4().makeTranslation(0, 0, 10)};
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  return {
    update(hand) {
      if (!hand) return;
      position.fromArray(hand.position);
      rotation.fromArray(hand.quaternion);
      worldToHand.value.compose(position, rotation, scale).invert();
    },
    apply(material) {
      material.onBeforeCompile = shader => {
        shader.uniforms.worldToHand = worldToHand;
        shader.vertexShader = "uniform mat4 worldToHand; varying vec3 gripPosition;\n" +
          shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
            gripPosition = (worldToHand * modelMatrix * vec4(transformed, 1.0)).xyz;`);
        shader.fragmentShader = "varying vec3 gripPosition;\n" +
          shader.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
            vec3 delta = abs(gripPosition - vec3(0.0, 0.0, .116)) - vec3(.021, .018, .024);
            float gap = length(max(delta, vec3(0.0)));
            float visibility = 1.0 - .84 * exp(-gap / .0045);
            reflectedLight.indirectDiffuse *= visibility;
            reflectedLight.indirectSpecular *= visibility;`);
      };
    },
  };
}

export function finishWorkcellMesh(mesh, chargerContact) {
  const m = mesh.material;
  if (!m?.isMeshStandardMaterial || m.map) return;
  if (m.opacity === 0) {
    mesh.castShadow = false;
    m.depthWrite = false;
    return;
  }
  const original = m.color.getHex();
  if (original === 0xc7cdd1) {
    mesh.geometry.computeBoundingBox();
    const size = mesh.geometry.boundingBox.getSize(new THREE.Vector3());
    if (Math.abs(size.x-.0016)<.0001 && Math.abs(size.z-.016)<.0001) {
      const center = mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
      mesh.geometry = new RoundedBoxGeometry(size.x,size.y,size.z,2,.00022);
      mesh.geometry.translate(center.x,center.y,center.z);
    }
  }
  if (original === 0xf6f6f2) {
    mesh.geometry.computeBoundingSphere();
    const diameter = 2 * mesh.geometry.boundingSphere.radius;
    if (diameter > .20) {
      mesh.material = m.clone();
      mesh.material.color.set("#c6c3b6");
      mesh.material.roughness = .59;
      mesh.material.metalness = .012;
      chargerContact.apply(mesh.material);
      return;
    }
  }
  const finish = finishes.get(original);
  if (!finish) return;
  m.color.set(finish[0]);
  m.roughness = finish[1];
  m.metalness = finish[2];
}

let environment;
export function loadStudioReflection() {
  if (!environment) {
    environment = new RGBELoader().loadAsync(import.meta.env.BASE_URL + "materials/workbench_256.hdr")
      .then(texture => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        return texture;
      }).catch(() => { environment = null; return null; });
  }
  return environment;
}

// All dressing is render-only. The physics meshes, the camera rig and the saved poses
// stay in their original frames. Only static fixtures receive baked contact shading.
export function installStudio(scene, renderer, reflection) {
  const group = new THREE.Group();
  group.name = "Workcell lighting and fixture details";
  group.userData.sensorOverlay = true; // excluded from the saved physics-mesh export
  const previous = { env:scene.environment, intensity:scene.environmentIntensity,
    rotation:scene.environmentRotation.clone(), tone:renderer.toneMapping, exposure:renderer.toneMappingExposure, shadow:renderer.shadowMap.type };
  let active = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .88;
  scene.environmentIntensity = .38;
  scene.environmentRotation.set(Math.PI / 2, 0, -.38, "ZXY");
  if (reflection) scene.environment = reflection;
  else loadStudioReflection().then(map => { if (active && map) scene.environment = map; });

  // The ceiling light spans both stations. The shorter side light falls off
  // across the strip and catches the vertical faces of the plated contacts.
  const key = new THREE.SpotLight("#fff2df", 3.55, 0, .94, .72, 2);
  key.position.set(.02, .90, 1.49);
  key.target.position.set(.42, .17, .08);
  key.castShadow = true;
  key.shadow.camera.near = .46;
  key.shadow.camera.far = 3.8;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -.00006;
  key.shadow.normalBias = .00010;
  key.shadow.radius = 5;

  const side = new THREE.SpotLight("#e4efff", 1.30, 0, 1.04, .90, 2);
  side.position.set(.95, -.48, .86);
  side.target.position.set(.44, -.32, .12);
  const sky = new THREE.HemisphereLight("#e6edf5", "#ccb69e", .24);
  sky.position.set(0, 0, 1);
  const benchFill = new THREE.PointLight("#fff7ea", .19, 0, 2);
  benchFill.position.set(.94, .56, .48);
  group.add(key, key.target, side, side.target, benchFill, sky);
  scene.add(group);

  const material = (color,roughness,metalness=0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
  const block = new THREE.BoxGeometry();
  function part(geometry, mat, x,y,z, sx,sy,sz) {
    const m = new THREE.Mesh(geometry,mat);
    m.position.set(x,y,z); m.scale.set(sx,sy,sz); m.receiveShadow = true;
    group.add(m); return m;
  }
  const releaseRoom = addWorkcellRoom(group);
  // Machined fixture grooves, countersunk fasteners and witness marks at physical scale.
  const graphite = material("#363b3e",.59,.3);
  const head = material("#93999a",.33,.83);
  const socket = material("#373b3d",.74,.14);
  const round = new THREE.CylinderGeometry(1,1,1,24);
  const hex = new THREE.CylinderGeometry(1,1,1,6);
  for (const g of [round,hex]) g.rotateX(Math.PI/2);
  for (const x of [-.122,.122]) {
    for (const y of [-.021,.021]) {
      part(round,head,.48+x,.42+y,.14508,.00225,.00225,.00022);
      part(hex,socket,.48+x,.42+y,.14522,.00105,.00105,.00008);
    }
  }
  const liner = material("#302f2c", .79);
  for (const offset of [-.084, 0, .084]) {
    for (const blade of [-.00635, .00635]) {
      const cx = .48 + offset + blade;
      for (const sign of [-1, 1]) {
        part(block, liner, cx + sign*.00166, .42, .1386, .00014, .008, .0120);
        part(block, liner, cx, .42 + sign*.00396, .1386, .0034, .00014, .0120);
      }
    }
  }
  for (const [x,y,w,d,h] of [[.48,.42,.28,.09,.10],[.48,-.42,.084,.068,.158]]) {
    for (const z of [h*.22,h*.77]) {
      for (const side of [-1,1]) {
        part(block,graphite,x,y+side*(d/2+.00008),z,w-.002,.00022,.0015);
        part(block,graphite,x+side*(w/2+.00008),y,z,.00022,d-.002,.0015);
      }
    }
  }

  const shadeCanvas = document.createElement("canvas");
  shadeCanvas.width = shadeCanvas.height = 128;
  const ctx = shadeCanvas.getContext("2d");
  const grad = ctx.createRadialGradient(64,64,4,64,64,63);
  grad.addColorStop(0,"rgba(10,13,16,.50)");grad.addColorStop(.66,"rgba(10,13,16,.22)");grad.addColorStop(1,"rgba(10,13,16,0)");
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  const shadeMap = new THREE.CanvasTexture(shadeCanvas);
  const shade = new THREE.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false,toneMapped:false});
  const plane = new THREE.PlaneGeometry();
  for(const [x,y,w,h] of [[0,-.42,.27,.26],[0,.42,.27,.26],[.48,.42,.38,.14],[.48,-.42,.14,.12]]) {
    const m=part(plane,shade,x,y,.00022,w,h,1);m.renderOrder=1;
  }
  const floorShade = part(plane,shade,BENCH.x,0,-BENCH.height+.001,BENCH.width*1.42,BENCH.length*1.38,1);
  floorShade.material = shade.clone();
  floorShade.material.opacity=.36;
  floorShade.renderOrder=1;
  return () => {
    releaseRoom();
    active=false; scene.remove(group);
    scene.environment=previous.env;scene.environmentIntensity=previous.intensity;
    scene.environmentRotation.copy(previous.rotation);
    renderer.shadowMap.type = previous.shadow;
    renderer.toneMapping=previous.tone;renderer.toneMappingExposure=previous.exposure;
    const mats=new Set();
    group.traverse(m=>{if(m.material)mats.add(m.material);});
    for(const m of mats)m.dispose();
    for(const g of [block,round,hex,plane])g.dispose();
    shadeMap.dispose();key.shadow.dispose();
  };
}
