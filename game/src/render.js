// Rendering: one atlas material, face-culled chunk meshes with baked ambient
// occlusion, a gradient sky with stars, a sun, dust motes and block particles.

import { CONFIG, BLOCK, BLOCK_INFO } from './config.js';
import { makeAtlas, makeSunTexture, tileUV } from './textures.js';

const CHUNK = 14;
const FACES = [
  {
    dir: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    normal: [1, 0, 0], shade: 0.8, kind: 'side',
  },
  {
    dir: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    normal: [-1, 0, 0], shade: 0.72, kind: 'side',
  },
  {
    dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    normal: [0, 1, 0], shade: 1.0, kind: 'top',
  },
  {
    dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    normal: [0, -1, 0], shade: 0.52, kind: 'bottom',
  },
  {
    dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    normal: [0, 0, 1], shade: 0.9, kind: 'side',
  },
  {
    dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    normal: [0, 0, -1], shade: 0.82, kind: 'side',
  },
];
const CORNER_UV = [[0, 1], [1, 1], [1, 0], [0, 0]];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(CONFIG.FOG_COLOR, CONFIG.FOG_DENSITY);

    this.camera = new THREE.PerspectiveCamera(68, 1, 0.05, 420);
    this.camera.rotation.order = 'YXZ';

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.setClearColor(0x090715, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    this.atlas = makeAtlas();
    this.blockMaterial = new THREE.MeshLambertMaterial({
      map: this.atlas,
      vertexColors: true,
    });
    this.glowMaterial = new THREE.MeshBasicMaterial({
      map: this.atlas,
      vertexColors: true,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: true,
    });
    this.gemLights = [];

    this.chunks = new Map();
    this.outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
      new THREE.LineBasicMaterial({ color: 0xffe8a3, transparent: true, opacity: 0.95 }),
    );
    this.outline.visible = false;
    this.outline.renderOrder = 3;
    this.scene.add(this.outline);

    this.buildSky();
    this.buildLights();
    this.buildParticles();
    this.buildMotes();

    this._onResize = () => this.resize(window.innerWidth, window.innerHeight);
    window.addEventListener('resize', this._onResize);
    this.resize(window.innerWidth, window.innerHeight);
  }

  resize(width, height) {
    this.camera.aspect = Math.max(0.1, width / height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  buildLights() {
    const hemi = new THREE.HemisphereLight(0xc8ecff, 0x2b1c3f, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffd6b0, 1.18);
    sun.position.set(-36, 76, -48);
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0x7f8dff, 0.32);
    fill.position.set(48, 18, 44);
    this.scene.add(fill);

    // The mirrored island has no sun on its underside, so a cool up-light keeps
    // the moss and stalactites readable from below.
    const underLight = new THREE.DirectionalLight(0x76d9ce, 0.6);
    underLight.position.set(-18, -60, 26);
    this.scene.add(underLight);

    this.playerLight = new THREE.PointLight(0xffd6a8, 0.55, 16, 2);
    this.scene.add(this.playerLight);
  }

  buildSky() {
    this.sunDirection = new THREE.Vector3(-0.5, 0.33, -0.8).normalize();
    const skyGeometry = new THREE.SphereGeometry(300, 40, 24);
    const skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x090720) },
        midColor: { value: new THREE.Color(0x4a2f60) },
        lowColor: { value: new THREE.Color(0xd77c8a) },
        sunDirection: { value: this.sunDirection.clone() },
        time: { value: 0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 lowColor;
        uniform vec3 sunDirection;
        uniform float time;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 color = mix(lowColor, midColor, smoothstep(0.42, 0.62, h));
          color = mix(color, topColor, smoothstep(0.55, 0.95, h));
          float sun = pow(max(dot(normalize(vDir), normalize(sunDirection)), 0.0), 28.0);
          float halo = pow(max(dot(normalize(vDir), normalize(sunDirection)), 0.0), 4.0);
          color += vec3(1.0, 0.56, 0.38) * sun * 0.85;
          color += vec3(0.85, 0.38, 0.5) * halo * 0.22;
          float band = sin(vDir.y * 42.0 + vDir.x * 7.0) * 0.012;
          color += band;
          float auroraA = exp(-pow((vDir.y - 0.14 - sin(vDir.x * 2.2 + time * 0.045) * 0.05) * 7.0, 2.0));
          float auroraB = exp(-pow((vDir.y - 0.36 - cos(vDir.z * 2.4 + time * 0.035) * 0.06) * 10.0, 2.0));
          color += vec3(0.12, 0.66, 0.6) * auroraA * 0.2;
          color += vec3(0.5, 0.16, 0.58) * auroraB * 0.14;
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });
    this.sky = new THREE.Mesh(skyGeometry, skyMaterial);
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);

    const sunTexture = makeSunTexture();
    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sunTexture,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      fog: false,
    }));
    this.sunSprite.position.copy(this.sunDirection).multiplyScalar(245);
    this.sunSprite.scale.set(62, 62, 1);
    this.sunSprite.renderOrder = -9;
    this.scene.add(this.sunSprite);

    const starPositions = [];
    const starColors = [];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 620; i++) {
      const theta = rand() * Math.PI * 2;
      const y = 0.08 + rand() * 0.92;
      const r = Math.sqrt(1 - y * y);
      starPositions.push(Math.cos(theta) * r * 250, y * 250, Math.sin(theta) * r * 250);
      const color = new THREE.Color().setHSL(0.5 + rand() * 0.22, 0.4, 0.72 + rand() * 0.25);
      starColors.push(color.r, color.g, color.b);
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    starGeometry.setAttribute('color', new THREE.Float32BufferAttribute(starColors, 3));
    this.stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({
      size: 1.5,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    }));
    this.stars.renderOrder = -8;
    this.scene.add(this.stars);
  }

  buildMotes() {
    const count = 260;
    const positions = new Float32Array(count * 3);
    this.moteBases = [];
    let seed = 4242;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = 6 + rand() * 26;
      const x = 28 + Math.cos(angle) * radius;
      const z = 28 + Math.sin(angle) * radius;
      const y = 36 + rand() * 22;
      this.moteBases.push({ x, y, z, phase: rand() * 10, speed: 0.1 + rand() * 0.22 });
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.motes = new THREE.Points(geometry, new THREE.PointsMaterial({
      color: 0xbfe9ff,
      size: 0.17,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    }));
    this.motes.frustumCulled = false;
    this.scene.add(this.motes);
  }

  buildParticles() {
    this.particleCount = 320;
    this.particles = [];
    const positions = new Float32Array(this.particleCount * 3).fill(-999);
    const colors = new Float32Array(this.particleCount * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.particleGeometry = geometry;
    this.particlePoints = new THREE.Points(geometry, new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
    for (let i = 0; i < this.particleCount; i++) {
      this.particles.push({
        life: 0,
        maxLife: 1,
        x: 0, y: -999, z: 0,
        vx: 0, vy: 0, vz: 0,
        r: 1, g: 1, b: 1,
      });
    }
  }

  buildAll(world) {
    for (const chunk of this.chunks.values()) {
      this.scene.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
      if (chunk.glow) {
        this.scene.remove(chunk.glow);
        chunk.glow.geometry.dispose();
      }
    }
    this.chunks.clear();
    this.world = world;
    this.buildGemLights(world);
    const chunksX = Math.ceil(world.width / CHUNK);
    const chunksZ = Math.ceil(world.depth / CHUNK);
    for (let cz = 0; cz < chunksZ; cz++) {
      for (let cx = 0; cx < chunksX; cx++) {
        this.buildChunk(world, cx, cz);
      }
    }
  }

  buildGemLights(world) {
    for (const light of this.gemLights) this.scene.remove(light);
    this.gemLights = [];
    if (!world) return;
    for (const gem of world.gems) {
      if (world.get(gem.x, gem.y, gem.z) !== BLOCK.GEM) continue;
      const light = new THREE.PointLight(0xff77dc, 0.75, 8, 2);
      light.position.set(gem.x + 0.5, gem.y + 0.5, gem.z + 0.5);
      this.scene.add(light);
      this.gemLights.push(light);
    }
  }

  buildChunk(world, cx, cz) {
    const key = `${cx},${cz}`;
    const existing = this.chunks.get(key);
    if (existing) {
      this.scene.remove(existing.mesh);
      existing.mesh.geometry.dispose();
      if (existing.glow) {
        this.scene.remove(existing.glow);
        existing.glow.geometry.dispose();
      }
      this.chunks.delete(key);
    }

    const positions = [];
    const normals = [];
    const uvs = [];
    const colors = [];
    const indices = [];
    const glowPositions = [];
    const glowNormals = [];
    const glowUvs = [];
    const glowColors = [];
    const glowIndices = [];

    const x0 = cx * CHUNK;
    const z0 = cz * CHUNK;
    const x1 = Math.min(world.width, x0 + CHUNK);
    const z1 = Math.min(world.depth, z0 + CHUNK);

    for (let y = 0; y < world.height; y++) {
      for (let z = z0; z < z1; z++) {
        for (let x = x0; x < x1; x++) {
          const type = world.get(x, y, z);
          if (type === BLOCK.AIR) continue;
          const info = BLOCK_INFO[type];
          if (!info) continue;

          for (const face of FACES) {
            const nx = x + face.dir[0];
            const ny = y + face.dir[1];
            const nz = z + face.dir[2];
            if (world.isSolid(nx, ny, nz)) continue;

            const tile = face.kind === 'top' ? info.top : face.kind === 'bottom' ? info.bottom : info.side;
            const rect = tileUV(tile);
            const baseIndex = positions.length / 3;
            const glowBaseIndex = glowPositions.length / 3;

            const tangentAxes = [0, 1, 2].filter((axis) => face.dir[axis] === 0);
            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              const px = x + corner[0];
              const py = y + corner[1];
              const pz = z + corner[2];
              positions.push(px, py, pz);
              normals.push(face.normal[0], face.normal[1], face.normal[2]);

              const cu = CORNER_UV[c];
              uvs.push(
                cu[0] === 0 ? rect.u0 : rect.u1,
                cu[1] === 0 ? rect.v0 : rect.v1,
              );

              const axisA = tangentAxes[0];
              const axisB = tangentAxes[1];
              const signA = corner[axisA] === 1 ? 1 : -1;
              const signB = corner[axisB] === 1 ? 1 : -1;
              const sample = (ox, oy, oz) => (world.isSolid(nx + ox, ny + oy, nz + oz) ? 1 : 0);
              const sideA = sample(
                axisA === 0 ? signA : 0,
                axisA === 1 ? signA : 0,
                axisA === 2 ? signA : 0,
              );
              const sideB = sample(
                axisB === 0 ? signB : 0,
                axisB === 1 ? signB : 0,
                axisB === 2 ? signB : 0,
              );
              const cornerSolid = sample(
                (axisA === 0 ? signA : 0) + (axisB === 0 ? signB : 0),
                (axisA === 1 ? signA : 0) + (axisB === 1 ? signB : 0),
                (axisA === 2 ? signA : 0) + (axisB === 2 ? signB : 0),
              );
              const aoLevel = sideA && sideB ? 0 : 3 - (sideA + sideB + cornerSolid);
              let light = (0.56 + aoLevel * 0.146) * face.shade;
              if (face.kind === 'bottom' && type === BLOCK.SKY_MEADOW) light *= 1.18;
              colors.push(light, light, light);

              const mossGlow = face.kind === 'bottom' && type === BLOCK.SKY_MEADOW;
              if (info.glow || mossGlow) {
                glowPositions.push(px, py, pz);
                glowNormals.push(face.normal[0], face.normal[1], face.normal[2]);
                glowUvs.push(
                  cu[0] === 0 ? rect.u0 : rect.u1,
                  cu[1] === 0 ? rect.v0 : rect.v1,
                );
                const boost = mossGlow ? 1.0 : 1.5;
                const gl = Math.min(1.5, light * boost);
                glowColors.push(gl, gl, gl);
              }
            }

            indices.push(baseIndex, baseIndex + 1, baseIndex + 2, baseIndex, baseIndex + 2, baseIndex + 3);
            if (info.glow || (face.kind === 'bottom' && type === BLOCK.SKY_MEADOW)) {
              glowIndices.push(
                glowBaseIndex, glowBaseIndex + 1, glowBaseIndex + 2,
                glowBaseIndex, glowBaseIndex + 2, glowBaseIndex + 3,
              );
            }
          }
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, this.blockMaterial);
    mesh.frustumCulled = true;
    this.scene.add(mesh);

    let glow = null;
    if (glowPositions.length > 0) {
      const glowGeometry = new THREE.BufferGeometry();
      glowGeometry.setAttribute('position', new THREE.Float32BufferAttribute(glowPositions, 3));
      glowGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(glowNormals, 3));
      glowGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(glowUvs, 2));
      glowGeometry.setAttribute('color', new THREE.Float32BufferAttribute(glowColors, 3));
      glowGeometry.setIndex(glowIndices);
      glowGeometry.computeBoundingSphere();
      glow = new THREE.Mesh(glowGeometry, this.glowMaterial);
      glow.renderOrder = 2;
      this.scene.add(glow);
    }

    this.chunks.set(key, { mesh, glow });
  }

  rebuildAt(world, x, z) {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    this.buildChunk(world, cx, cz);
    if (x % CHUNK === 0) this.buildChunk(world, cx - 1, cz);
    if ((x + 1) % CHUNK === 0) this.buildChunk(world, cx + 1, cz);
    if (z % CHUNK === 0) this.buildChunk(world, cx, cz - 1);
    if ((z + 1) % CHUNK === 0) this.buildChunk(world, cx, cz + 1);
    this.buildGemLights(world);
  }

  updateCamera(player) {
    const eye = player.eyePosition();
    this.camera.position.copy(eye);
    this.camera.rotation.set(player.pitch, player.yaw, player.roll, 'YXZ');
    this.playerLight.position.set(eye.x, eye.y - 1.0, eye.z);
  }

  setFreeCamera(position, target) {
    this.camera.position.copy(position);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(target);
    this.playerLight.position.copy(position);
  }

  setHighlight(hit) {
    if (!hit) {
      this.outline.visible = false;
      return;
    }
    this.outline.visible = true;
    this.outline.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  }

  spawnBurst(x, y, z, hexColor, count = 16, force = 3) {
    const color = new THREE.Color(hexColor);
    let spawned = 0;
    for (const particle of this.particles) {
      if (spawned >= count) break;
      if (particle.life > 0) continue;
      particle.life = 0.45 + Math.random() * 0.55;
      particle.maxLife = particle.life;
      particle.x = x + (Math.random() - 0.5) * 0.7;
      particle.y = y + (Math.random() - 0.5) * 0.7;
      particle.z = z + (Math.random() - 0.5) * 0.7;
      particle.vx = (Math.random() - 0.5) * force;
      particle.vy = (Math.random() - 0.2) * force;
      particle.vz = (Math.random() - 0.5) * force;
      particle.r = Math.min(1, color.r + Math.random() * 0.25);
      particle.g = Math.min(1, color.g + Math.random() * 0.25);
      particle.b = Math.min(1, color.b + Math.random() * 0.25);
      spawned++;
    }
  }

  updateParticles(dt, gravitySign) {
    const positions = this.particleGeometry.attributes.position.array;
    const colors = this.particleGeometry.attributes.color.array;
    for (let i = 0; i < this.particles.length; i++) {
      const particle = this.particles[i];
      if (particle.life <= 0) {
        positions[i * 3 + 1] = -999;
        continue;
      }
      particle.life -= dt;
      particle.vy -= gravitySign * 11 * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.z += particle.vz * dt;
      const fade = Math.max(0, particle.life / particle.maxLife);
      positions[i * 3] = particle.x;
      positions[i * 3 + 1] = particle.y;
      positions[i * 3 + 2] = particle.z;
      colors[i * 3] = particle.r * fade;
      colors[i * 3 + 1] = particle.g * fade;
      colors[i * 3 + 2] = particle.b * fade;
    }
    this.particleGeometry.attributes.position.needsUpdate = true;
    this.particleGeometry.attributes.color.needsUpdate = true;
  }

  updateMotes(time) {
    const positions = this.motes.geometry.attributes.position.array;
    for (let i = 0; i < this.moteBases.length; i++) {
      const mote = this.moteBases[i];
      positions[i * 3] = mote.x + Math.sin(time * mote.speed + mote.phase) * 1.3;
      positions[i * 3 + 1] = mote.y + Math.sin(time * mote.speed * 0.7 + mote.phase * 2) * 1.8;
      positions[i * 3 + 2] = mote.z + Math.cos(time * mote.speed + mote.phase) * 1.3;
    }
    this.motes.geometry.attributes.position.needsUpdate = true;
  }

  render(time) {
    this.updateMotes(time);
    if (this.stars) this.stars.rotation.y = time * 0.0035;
    if (this.sky) this.sky.material.uniforms.time.value = time;
    this.renderer.render(this.scene, this.camera);
  }
}
