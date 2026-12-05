import * as THREE from "three";
import { applyRoomBounce, loadRoomBounce } from "./workcellBounce.js";

// Positions are in metres in the recorded workcell frame. z=0 is the work surface.
export const BENCH = { x:.395, width:1.24, length:1.80, thickness:.038, height:.86 };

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
  const wall = finish("#dad7ce", .94);
  const westPaint = wall.clone(), northPaint = wall.clone();
  const ceilingPaint = finish("#e0e0d8", .94);
  const curb = finish("#828780", .76);
  const tile = finish("#a2a6a0", .87);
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
  const seal = finish("#91958e", .9);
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

  const trim = finish("#929b9b", .42, .45);
  const doors = finish("#a0a69d", .57);
  const carcass = finish("#798079", .69);
  const counter = finish("#61665f", .53);
  const handle = finish("#546060", .43, .6);
  // Storage counter and a recessed, frosted observation window on the back wall.
  const length = 2.70, bay = length/5, centerY = .70;
  box(carcass,west+.30,centerY,ground+.45,.58,length,.76);
  box(rubber,west+.26,centerY,ground+.035,.47,length-.12,.07);
  box(counter,west+.31,centerY,ground+.854,.64,length+.05,.048);
  for (let i=0;i<5;i++) {
    const y=centerY-length/2+(i+.5)*bay;
    box(doors,west+.598,y,ground+.45,.025,bay-.009,.746);
    box(handle,west+.623,y+bay*.25,ground+.65,.025,.015,.112);
  }
  const glazing = finish("#a8bcc0", .3, .12);
  glazing.emissive.set("#9fbbc2"); glazing.emissiveIntensity=.40;
  const reveal=finish("#7b8888",.66);
  for (const z of [low,high]) box(trim,west-.035,wy,z,.17,ww+.08,.032);
  for (const y of [left,right,wy+.22]) box(trim,west-.035,y,wz,.17,.035,wh);
  box(counter,west+.052,wy,low-.032,.22,ww+.10,.026);
  const glass=new THREE.MeshPhysicalMaterial({color:"#b8d7d5",roughness:.16,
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
  const casing=finish("#cecfc6",.52), fascia=finish("#b7c1bb",.60);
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

  const door = finish("#a7b4b1", .62);
  const yDoor=north-.033, xDoor=.62, doorHeight=2.06;
  box(trim,xDoor,yDoor,ground+doorHeight/2,1.00,.055,doorHeight);
  box(door,xDoor,yDoor-.034,ground+(doorHeight-.04)/2,.92,.025,doorHeight-.04);
  box(trim,xDoor-.18,yDoor-.054,ground+1.51,.31,.019,.61);
  box(glazing,xDoor-.18,yDoor-.065,ground+1.51,.264,.008,.564);
  box(trim,xDoor,yDoor-.054,ground+.13,.90,.009,.22);
  box(handle,xDoor+.33,yDoor-.073,ground+.96,.13,.052,.019);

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
    const materials = new Set([...batches.keys(), wall, westPaint, northPaint, ceilingPaint]);
    for (const mat of materials) mat.dispose();
    glass.dispose();
    floorMap.dispose();
    panel.dispose();
    cube.dispose();
  };
}
