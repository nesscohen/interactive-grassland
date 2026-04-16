/* SUPER COMPLEX SUNSET HILLS - STABLE VERSION
  - Added: Hopping bunnies with procedural animation
  - Added: Diverse flowers and autonomous butterflies
  - Fixed: Terrain height clamping for all animals
*/

let mainShader, skyShader;
let grassMesh, flowerMeshes = [], terrainMesh, animalMesh, treeMesh, bunnyMesh;
let flock = [], deer = [], butterflies = [], bunnies = [];
let sunDir;

// --- SHADERS ---
const vertMain = `
  precision highp float;
  attribute vec3 aPosition;
  attribute vec2 aTexCoord;
  attribute vec3 aNormal;
  uniform mat4 uModelViewMatrix;
  uniform mat4 uProjectionMatrix;
  uniform float uTime;
  varying vec2 vTexCoord;
  varying vec3 vNormal;

  void main() {
    vTexCoord = aTexCoord;
    vNormal = aNormal;
    vec3 pos = aPosition;
    float sway = sin(uTime * 1.5 + pos.x * 0.05) * pow(vTexCoord.y, 2.0) * 8.0;
    pos.x += sway;
    gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragMain = `
  precision highp float;
  varying vec3 vNormal;
  uniform vec3 uBaseCol;
  uniform vec3 uSunDir;

  void main() {
    float diff = max(dot(normalize(vNormal), normalize(uSunDir)), 0.0);
    vec3 sunsetOrange = vec3(1.0, 0.6, 0.3);
    vec3 col = mix(uBaseCol, sunsetOrange, diff * 0.5);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const fragSky = `
  precision highp float;
  varying vec2 vTexCoord;
  uniform vec2 uSunPos;

  void main() {
    vec3 top = vec3(0.05, 0.1, 0.25);
    vec3 bottom = vec3(0.9, 0.4, 0.15);
    vec3 sky = mix(top, bottom, smoothstep(-0.2, 0.8, 1.0 - vTexCoord.y));
    float dist = distance(vTexCoord, uSunPos);
    float sunGlow = exp(-dist * 12.0);
    float sunDisc = smoothstep(0.045, 0.04, dist);
    vec3 sunCol = vec3(1.0, 0.95, 0.8) * sunDisc + vec3(1.0, 0.5, 0.2) * sunGlow;
    gl_FragColor = vec4(sky + sunCol, 1.0);
  }
`;

function setup() {
  createCanvas(windowWidth, windowHeight, WEBGL);
  sunDir = createVector(0.4, -0.3, 1.0);
  mainShader = createShader(vertMain, fragMain);
  skyShader = createShader(vertMain, fragSky);

  // 1. Build Custom Assets
  grassMesh = buildGeometry(() => {
    noStroke();
    beginShape(TRIANGLE_STRIP);
    let w = 1.0, h = 25;
    vertex(-w, 0, 0, 0, 0, 0, 1, 0); vertex(w, 0, 0, 1, 0, 0, 1, 0);
    vertex(-w/2, -h/2, 0, 0, 0.5, 0, 1, 0); vertex(w/2, -h/2, 0, 1, 0.5, 0, 1, 0);
    vertex(0, -h, 0, 0.5, 1, 0, 1, 0);
    endShape();
  });

  // Generate 3 types of flowers
  let flowerColors = [[255, 100, 150], [180, 100, 255], [100, 200, 255]];
  for (let c of flowerColors) {
    flowerMeshes.push(buildGeometry(() => {
      noStroke();
      fill(20, 100, 20); cylinder(1, 15);
      translate(0, -15, 0); fill(255, 255, 0); sphere(2);
      fill(c[0], c[1], c[2]);
      for(let i=0; i<6; i++) { rotateY(TWO_PI/6); push(); translate(4,0,0); sphere(3); pop(); }
    }));
  }

  // Bunny Geometry
  bunnyMesh = buildGeometry(() => {
    noStroke();
    fill(200, 180, 160);
    push(); scale(1, 0.8, 1.2); sphere(8); pop(); // Body
    push(); translate(0, -6, 8); sphere(5); pop(); // Head
    fill(220, 200, 180);
    push(); translate(3, -12, 8); rotateX(0.2); box(2, 8, 1); pop(); // Ear L
    push(); translate(-3, -12, 8); rotateX(0.2); box(2, 8, 1); pop(); // Ear R
    fill(255); push(); translate(0, 0, -8); sphere(3); pop(); // Tail
  });

  treeMesh = buildGeometry(() => {
    noStroke();
    fill(50, 30, 15); cylinder(8, 80);
    translate(0, -60, 0); fill(20, 80, 20); sphere(40);
  });

  animalMesh = buildGeometry(() => {
    noStroke();
    fill(120, 80, 50);
    push(); scale(1, 0.7, 1.6); box(20); pop();
    push(); translate(0, -12, 12); rotateX(-0.5); box(8, 18, 8);
    translate(0, -12, 5); box(10, 10, 12);
    fill(0); push(); translate(4, -2, 6); sphere(1.5); pop();
    push(); translate(-4, -2, 6); sphere(1.5); pop();
    pop();
    fill(100, 60, 40);
    for(let x of [-7, 7]) for(let z of [-10, 10]) {
      push(); translate(x, 12, z); box(4, 20, 4); pop();
    }
  });

  terrainMesh = buildGeometry(() => {
    noStroke();
    let size = 2000, res = 50; 
    for(let z=0; z<res; z++) {
      beginShape(TRIANGLE_STRIP);
      for(let x=0; x<=res; x++) {
        let xPos = map(x, 0, res, -size, size);
        let zPos1 = map(z, 0, res, -size, size);
        let zPos2 = map(z+1, 0, res, -size, size);
        vertex(xPos, noise(x * 0.1, z * 0.1) * -150, zPos1);
        vertex(xPos, noise(x * 0.1, (z + 1) * 0.1) * -150, zPos2);
      }
      endShape();
    }
  });

  // 2. Init Logic
  for(let i=0; i<30; i++) flock.push(new Bird());
  for(let i=0; i<6; i++) deer.push({ x: random(-700, 700), z: random(-600, 200), rot: random(TWO_PI) });
  for(let i=0; i<12; i++) bunnies.push(new Bunny());
  
  butterflies.push(new Butterfly(true)); 
  for(let i=0; i<6; i++) butterflies.push(new Butterfly(false));
}

function getTerrainHeight(x, z) {
  return noise(map(x, -1000, 1000, 0, 5), map(z, -1000, 1000, 0, 5)) * -150;
}

function draw() {
  background(0);
  noStroke();
  camera(0, -180, 550, 0, -80, 0, 0, 1, 0);
  let t = millis()/1000;

  shader(skyShader);
  skyShader.setUniform('uSunPos', [0.8, 0.4]);
  push(); translate(0, 0, -1500); scale(25); plane(width, height); pop();

  shader(mainShader);
  mainShader.setUniform('uTime', t);
  mainShader.setUniform('uSunDir', [sunDir.x, sunDir.y, sunDir.z]);

  push();
  translate(0, 120, 0);
  mainShader.setUniform('uBaseCol', [0.1, 0.35, 0.1]);
  model(terrainMesh);

  for(let i=0; i<1200; i++) {
    let x = (noise(i) - 0.5) * 1800;
    let z = (noise(i, 77) - 0.5) * 1800;
    let y = getTerrainHeight(x, z);
    push();
    translate(x, y, z);
    if(i < 15) {
      mainShader.setUniform('uBaseCol', [0.05, 0.3, 0.1]);
      model(treeMesh);
    } else if (i % 20 === 0) {
      rotateZ(sin(t + i) * 0.1); 
      model(flowerMeshes[i % flowerMeshes.length]);
    } else {
      mainShader.setUniform('uBaseCol', [0.2, 0.5, 0.1]);
      model(grassMesh);
    }
    pop();
  }

  // Draw Deer
  for(let d of deer) {
    let y = getTerrainHeight(d.x, d.z);
    push();
    translate(d.x, y - 12, d.z);
    rotateY(d.rot + sin(frameCount * 0.01));
    mainShader.setUniform('uBaseCol', [0.45, 0.3, 0.2]);
    model(animalMesh);
    pop();
  }

  // Draw Bunnies
  for(let b of bunnies) {
    b.update();
    push();
    translate(b.pos.x, b.pos.y - 4, b.pos.z);
    rotateY(b.rot);
    mainShader.setUniform('uBaseCol', [0.8, 0.7, 0.6]);
    model(bunnyMesh);
    pop();
  }
  pop();

  resetShader();
  for(let b of flock) { b.update(); b.display(); }
  for(let bf of butterflies) {
    bf.update(mouseX - width/2, mouseY - height/2);
    bf.display();
  }
}

class Bunny {
  constructor() {
    this.pos = createVector(random(-800, 800), 0, random(-800, 200));
    this.rot = random(TWO_PI);
    this.hopT = 0;
    this.isHopping = false;
    this.nextHop = frameCount + random(60, 200);
  }
  update() {
    if (!this.isHopping && frameCount > this.nextHop) {
      this.isHopping = true;
      this.hopT = 0;
      this.rot += random(-1, 1);
    }
    if (this.isHopping) {
      this.hopT += 0.1;
      let hopY = sin(this.hopT * PI) * -15; // Vertical arc
      this.pos.x += cos(this.rot) * 2;
      this.pos.z -= sin(this.rot) * 2;
      this.pos.y = getTerrainHeight(this.pos.x, this.pos.z) + hopY;
      if (this.hopT >= 1) {
        this.isHopping = false;
        this.nextHop = frameCount + random(60, 200);
      }
    } else {
      this.pos.y = getTerrainHeight(this.pos.x, this.pos.z);
    }
    // Keep in bounds
    if(abs(this.pos.x) > 900 || abs(this.pos.z) > 900) {
      this.rot += PI;
    }
  }
}

class Bird {
  constructor() {
    this.pos = createVector(random(-900, 900), random(-500, -300), random(-900, 0));
    this.speed = random(1.5, 3);
  }
  update() {
    this.pos.x += this.speed;
    if(this.pos.x > 900) this.pos.x = -900;
  }
  display() {
    push(); translate(this.pos.x, this.pos.y, this.pos.z);
    fill(20); triangle(-10, sin(frameCount*0.2)*8, 10, sin(frameCount*0.2)*8, 0, 0); 
    pop();
  }
}

class Butterfly {
  constructor(isFollower) {
    this.isFollower = isFollower;
    this.seed = random(1000);
    this.pos = isFollower ? createVector(0, 0, 300) : createVector(random(-500, 500), random(-200, 0), random(-600, 0));
    this.vel = createVector(0, 0, 0);
  }
  update(tx, ty) {
    let target = this.isFollower ? createVector(tx, ty, 350) : 
                 createVector(noise(frameCount*0.01, this.seed)*2000-1000, noise(frameCount*0.01, this.seed+100)*400-300, noise(frameCount*0.01, this.seed+200)*800-800);
    let force = p5.Vector.sub(target, this.pos).mult(this.isFollower ? 0.04 : 0.01);
    this.vel.add(force).limit(this.isFollower ? 4 : 2);
    this.pos.add(this.vel);
  }
  display() {
    push();
    translate(this.pos.x, this.pos.y, this.pos.z);
    if(!this.isFollower) scale(0.6);
    let flap = sin(frameCount * 0.4 + this.seed) * 1.5;
    for(let side of [-1, 1]) {
      push(); rotateY(flap * side); scale(side, 1, 1);
      fill(10); rect(-1, -11, 12, 22); 
      fill(255, 120, 0); rect(0, -10, 10, 20); 
      pop();
    }
    fill(10); ellipse(0, 0, 3, 15); 
    pop();
  }
}