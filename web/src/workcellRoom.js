import * as THREE from "three";
import { applyRoomBounce, loadRoomBounce } from "./workcellBounce.js";

// Positions are in metres in the recorded workcell frame. z=0 is the work surface.
export const BENCH = { x:.395, width:1.24, length:1.80, thickness:.038, height:.86 };

let roomMaps, loading;
export function loadRoomFinishMaps() {
  loading ??= Promise.all(["door-veneer", "mineral-grain"].map(async name => {
    const texture = await new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + "materials/" + name + ".webp");
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  })).then(([veneer,grain]) => (roomMaps = {veneer,grain}))
    .catch(() => { loading = null; return null; });
  return loading;
}

export function addWorkcellRoom(parent) {
  const group = new THREE.Group();
  group.name = "Robotics laboratory";
  parent.add(group);
  const cube = new THREE.BoxGeometry();
  const batches = new Map();
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const position = new THREE.Vector3();
  function finish(color, roughness = .7, metalness = 0) {
    return new THREE.MeshStandardMaterial({color, roughness, metalness});
  }
  function box(mat, x, y, z, width, length, height) {
    matrix.compose(position.set(x,y,z), rotation, scale.set(width,length,height));
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(matrix.clone());
  }

  const ground = -BENCH.height;
  const steel = finish("#636d70", .46, .48);
  const rubber = finish("#363b39", .86);
  const frameTop = -BENCH.thickness;
  const foot = ground + .027;
  const inset = .065;
  const dx = BENCH.width / 2 - inset, dy = BENCH.length / 2 - inset;
  for (const side of [-1, 1]) {
    const x = BENCH.x + side * dx;
    const y = side * dy;
    for (const end of [-dy,dy]) {
      box(steel, x,end,(frameTop+foot)/2, .048,.048,frameTop-foot);
      box(rubber,x,end,ground+.0135,.060,.060,.027);
    }
    box(steel,x,0,frameTop-.035,.042,2*dy,.070);
    box(steel,BENCH.x,y,frameTop-.035,2*dx,.042,.070);
    box(steel,BENCH.x,y,ground+.21,2*dx,.035,.045);
  }
  box(steel,BENCH.x-dx,0,ground+.21,.035,2*dy,.045);

  const west = -2.12, east = 4.85, south = -4.5, north = 3.05, ceiling = 2.25;
  const cx = (west+east)/2, cy = (south+north)/2;
  const wall = finish("#e1ddd7", .94);
  const westPaint = wall.clone(), northPaint = wall.clone();
  const ceilingPaint = finish("#e4e1dd", .94);
  const curb = finish("#827f80", .76);
  const tile = finish("#a7a4a2", .87);
  const tileCanvas = document.createElement("canvas");
  tileCanvas.width=tileCanvas.height=192;
  const ctx=tileCanvas.getContext("2d");
  const pixel=ctx.createImageData(192,192);
  let seed=4721;
  for (let i=0;i<pixel.data.length;i+=4) {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const value=228 + ((seed>>>24)%24);
    pixel.data.set([value,value,value,255],i);
  }
  ctx.putImageData(pixel,0,0);
  const floorMap = new THREE.CanvasTexture(tileCanvas);
  floorMap.colorSpace=THREE.SRGBColorSpace;
  tile.map=floorMap;
  const seal = finish("#908d8c", .9);
  const floorWidth = east-west, floorLength = north-south;
  box(seal, cx,cy,ground-.031, floorWidth,floorLength,.052);
  // Flush linoleum tiles with narrow joints.
  for (let x=west; x<east; x+=1.2) {
    for (let y=south; y<north; y+=1.2) {
      const w=Math.min(1.2,east-x), l=Math.min(1.2,north-y);
      box(tile,x+w/2,y+l/2,ground-.004,w-.002,l-.002,.008);
    }
  }
  // Single-sided interior walls keep orbit views usable at the room boundary.
  const panel = new THREE.PlaneGeometry();
  function wallPanel(mat, x,y,z, w,h, normal) {
    const m = new THREE.Mesh(panel,mat);
    m.position.set(x,y,z); m.scale.set(w,h,1);
    if (normal[2]===0) m.up.set(0,0,1);
    m.lookAt(x+normal[0],y+normal[1],z+normal[2]);
    m.receiveShadow=true; group.add(m);
  }
  const mid=(ceiling+ground)/2, h=ceiling-ground;
  const wy=.70, wz=.91, ww=2.15, wh=.88;
  // Four reveals open onto a shallow glazed corridor beyond the storage counter.
  const low=wz-wh/2, high=wz+wh/2, left=wy-ww/2, right=wy+ww/2;
  wallPanel(westPaint,west,cy,(ground+low)/2,floorLength,low-ground,[1,0,0]);
  wallPanel(westPaint,west,cy,(high+ceiling)/2,floorLength,ceiling-high,[1,0,0]);
  wallPanel(westPaint,west,(south+left)/2,wz,left-south,wh,[1,0,0]);
  wallPanel(westPaint,west,(north+right)/2,wz,north-right,wh,[1,0,0]);
  wallPanel(wall,east,cy,mid,floorLength,h,[-1,0,0]);
  wallPanel(northPaint,cx,north,mid,floorWidth,h,[0,-1,0]);
  wallPanel(wall,cx,south,mid,floorWidth,h,[0,1,0]);
  wallPanel(ceilingPaint,cx,cy,ceiling,floorWidth,floorLength,[0,0,-1]);
  for (const x of [west+.01,east-.01]) box(curb,x,cy,ground+.052,.018,floorLength,.104);
  for (const y of [south+.01,north-.01]) box(curb,cx,y,ground+.052,floorWidth,.018,.104);

  const trim = finish("#aaa9ab", .42, .45);
  const doors = finish("#bab4b4", .57);
  const carcass = finish("#767273", .69);
  const counter = finish("#615e61", .53);
  const handle = finish("#68686c", .43, .6);
  // Storage counter and a recessed, frosted observation window on the back wall.
  const pull = finish("#a8a7a8", .29, .76);
  const shadowGap = finish("#454346", .81);
  const length = 2.70, bay = length/5, centerY = .70;
  box(carcass,west+.30,centerY,ground+.45,.58,length,.76);
  box(rubber,west+.26,centerY,ground+.035,.47,length-.12,.07);
  box(counter,west+.31,centerY,ground+.854,.64,length+.05,.048);
  // The recessed plinth and the rail under the counter read across the cabinet run.
  box(shadowGap,west+.58,centerY,ground+.814,.040,length-.018,.030);
  function cabinetPull(y,z) {
    for (const end of [-.066,.066]) box(pull,west+.632,y+end,z,.039,.012,.013);
    box(pull,west+.653,y,z,.013,.144,.014);
  }
  for (let i=0;i<5;i++) {
    const y=centerY-length/2+(i+.5)*bay;
    if (i===0 || i===3) {
      for (const [z,height] of [[.190,.226],[.447,.270],[.704,.226]]) {
        box(doors,west+.598,y,ground+z,.025,bay-.010,height);
        cabinetPull(y,ground+z+height/2-.049);
      }
    } else {
      box(doors,west+.598,y,ground+.45,.025,bay-.010,.746);
      cabinetPull(y+(i===2?-.115:.115),ground+.745);
    }
  }
  const glazing = finish("#b8bfc6", .3, .12);
  glazing.emissive.set("#bbc5d1"); glazing.emissiveIntensity=.40;
  const reveal=finish("#828489",.66);
  for (const z of [low,high]) box(trim,west-.035,wy,z,.17,ww+.08,.032);
  for (const y of [left,right,wy+.22]) box(trim,west-.035,y,wz,.17,.035,wh);
  box(counter,west+.052,wy,low-.032,.22,ww+.10,.026);
  const glass=new THREE.MeshPhysicalMaterial({color:"#cbd2db",roughness:.16,
    metalness:0,transparent:true,opacity:.21,depthWrite:false});
  wallPanel(glass,west-.08,wy,wz,ww,wh,[1,0,0]);
  // The return walls and distant interior give the glass parallax while orbiting.
  box(glazing,west-1.48,wy,wz,.07,5.2,2.7);
  for (const y of [wy-2.55,wy+2.55]) box(wall,west-.78,y,wz,1.55,.05,2.7);
  for (const z of [wz-1.31,wz+1.31]) box(wall,west-.78,wy,z,1.55,5.2,.05);
  box(reveal,west-1.42,wy-.42,wz,.045,.041,2.5);
  box(reveal,west-1.42,wy+1.12,wz,.045,.040,2.5);
  box(trim,west-1.41,wy,wz-.15,.045,5.1,.026);
  const daylight = new THREE.PointLight("#e5f0ff",1.20,5.8,2);
  daylight.position.set(west+.40,wy+.45,wz+.32);
  group.add(daylight);

  // Compact bench supply with its screen asleep.
  const casing=finish("#cecfc6",.52), fascia=finish("#b9b7b7",.60);
  const display=finish("#293b3e",.22);
  const iy=1.65, base=ground+.878, ix=west+.37;
  for (const side of [-1,1]) box(rubber,ix,iy+side*.09,base+.008,.15,.033,.016);
  box(casing,ix,iy,base+.105,.21,.29,.178);
  box(fascia,ix+.111,iy,base+.105,.012,.278,.16);
  box(display,ix+.119,iy+.031,base+.126,.004,.143,.052);
  for(const y of [-.100,-.062]) box(handle,ix+.125,iy+y,base+.094,.017,.017,.027);
  // A wall service rail above the counter and a pair of duplex outlet plates.
  box(carcass,west+.022,centerY,.22,.043,length,.061);
  const socketPlate=finish("#dadbd4",.70);
  for (const y of [-.10,1.48]) {
    box(socketPlate,west+.049,y,.22,.012,.13,.077);
    for (const offset of [-.030,.030]) box(handle,west+.056,y+offset,.22,.004,.017,.020);
  }

  // A flush hardwood leaf with a recessed glazed opening. Coordinates are metres.
  const veneer = finish("#ad8b72", .49);
  const gasket = finish("#3b393b", .76);
  const stainless = finish("#bcbcc0", .34, .72);
  const jamb = finish("#a19b98", .62);
  const doorX=.62, faceY=north-.078, width=.92, height=2.02;
  const lightX=doorX-.17, lightZ=ground+1.50, lightW=.255, lightH=.545;
  const outline = new THREE.Shape();
  outline.moveTo(-width/2,0); outline.lineTo(width/2,0);
  outline.lineTo(width/2,height); outline.lineTo(-width/2,height); outline.closePath();
  const hole = new THREE.Path();
  const leftX=lightX-doorX-lightW/2, bottom=1.50-lightH/2;
  hole.moveTo(leftX,bottom); hole.lineTo(leftX,bottom+lightH);
  hole.lineTo(leftX+lightW,bottom+lightH); hole.lineTo(leftX+lightW,bottom); hole.closePath();
  outline.holes.push(hole);
  const leafGeometry = new THREE.ExtrudeGeometry(outline,{depth:.038,bevelEnabled:false});
  const uv=leafGeometry.attributes.uv, vertices=leafGeometry.attributes.position;
  for (let i=0;i<uv.count;i++) uv.setXY(i,vertices.getX(i)/width+.5,vertices.getY(i)/height);
  const leaf = new THREE.Mesh(leafGeometry,veneer);
  leaf.rotation.x=Math.PI/2; leaf.position.set(doorX,faceY+.038,ground+.009);
  leaf.receiveShadow=true; group.add(leaf);
  for (const side of [-1,1]) {
    box(jamb,doorX+side*(width/2+.030),faceY+.015,ground+height/2+.02,.047,.097,height+.04);
    box(gasket,doorX+side*(width/2+.003),faceY+.012,ground+height/2+.009,.006,.036,height);
  }
  box(jamb,doorX,faceY+.015,ground+height+.040,width+.106,.097,.047);
  box(gasket,doorX,faceY+.012,ground+height+.015,width+.009,.036,.009);
  const glassZ=lightZ+.009;
  box(glazing,lightX,faceY+.030,glassZ,lightW,.008,lightH);
  for (const side of [-1,1]) {
    box(stainless,lightX+side*lightW/2,faceY-.002,glassZ,.018,.014,lightH+.018);
    box(stainless,lightX,faceY-.002,glassZ+side*lightH/2,lightW+.018,.014,.018);
    box(gasket,lightX+side*(lightW/2-.012),faceY+.007,glassZ,.006,.008,lightH-.023);
    box(gasket,lightX,faceY+.007,glassZ+side*(lightH/2-.012),lightW-.023,.008,.006);
  }
  // Brushed kick plate, countersunk fixings and a returned lever on its backplate.
  box(stainless,doorX,faceY-.002,ground+.139,width-.035,.004,.222);
  for (const x of [-.422,.422]) for (const z of [.049,.229])
    box(handle,doorX+x,faceY-.0045,ground+z,.006,.0015,.006);
  const lockX=doorX+.365, gripZ=ground+.983;
  box(stainless,lockX,faceY-.006,gripZ-.012,.044,.012,.157);
  box(handle,lockX,faceY-.032,gripZ+.019,.019,.048,.018);
  box(pull,lockX-.053,faceY-.058,gripZ+.019,.126,.019,.020);
  box(pull,lockX-.113,faceY-.047,gripZ+.019,.012,.028,.020);
  for (const z of [.24,1.02,1.79])
    box(stainless,doorX-width/2-.004,faceY-.002,ground+z,.012,.019,.075);

  const light = finish("#edf0ea", .86);
  light.emissive.set("#fff8e9"); light.emissiveIntensity=1.3;
  for (const y of [-1.4,1.2]) {
    box(trim,.35,y,ceiling-.032,1.18,.27,.063);
    box(light,.35,y,ceiling-.066,1.12,.22,.010);
  }

  for (const [mat, transforms] of batches) {
    const mesh = new THREE.InstancedMesh(cube,mat,transforms.length);
    transforms.forEach((transform,i)=>mesh.setMatrixAt(i,transform));
    mesh.receiveShadow=true;
    mesh.castShadow = [steel,carcass,counter,doors].includes(mat);
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  let active = true;
  function applyFinishes(maps) {
    if (!active || !maps) return;
    veneer.color.set("#ffffff");
    veneer.map = maps.veneer;
    counter.map = maps.grain;
    for (const mat of [westPaint,northPaint,wall,doors,counter]) {
      mat.bumpMap = maps.grain;
      mat.bumpScale = mat===counter ? .00035 : .00012;
      mat.needsUpdate = true;
    }
    veneer.needsUpdate = true;
  }
  if (roomMaps) applyFinishes(roomMaps);
  else loadRoomFinishMaps().then(applyFinishes);
  loadRoomBounce().then(texture => {
    if (!active) return;
    for (const [mat,chart] of [[tile,0],[westPaint,2],[northPaint,3],[doors,4],[counter,5]]) {
      applyRoomBounce(mat, texture, chart);
    }
  });
  return () => {
    active = false;
    group.removeFromParent();
    group.traverse(mesh => { if (mesh.isInstancedMesh) mesh.dispose(); });
    const materials = new Set([...batches.keys(), wall, westPaint, northPaint, ceilingPaint,veneer]);
    for (const mat of materials) mat.dispose();
    glass.dispose();
    floorMap.dispose();
    leafGeometry.dispose();
    panel.dispose();
    cube.dispose();
  };
}
