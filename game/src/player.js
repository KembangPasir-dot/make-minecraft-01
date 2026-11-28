// The player is a small axis-aligned body that can stand on the island's top
// or hang from the mirrored island's underside. gravitySign +1 pulls down,
// -1 pulls up; cameraUp is the opposite way and follows the head.

import { CONFIG } from './config.js';

const EPS = 0.0001;

function approach(value, target, maxDelta) {
  if (value < target) return Math.min(value + maxDelta, target);
  return Math.max(value - maxDelta, target);
}

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = new THREE.Vector3(0, 0, 0);
    this.vel = new THREE.Vector3(0, 0, 0);
    this.gravitySign = 1;
    this.yaw = 0;
    this.pitch = -0.05;
    this.roll = 0;
    this.grounded = true;
    this.alive = true;
    this.energy = CONFIG.START_ENERGY;
    this.bobPhase = 0;
    this.bobAmount = 0;
    this.stepDistance = 0;
    this.radius = CONFIG.PLAYER_RADIUS;
    this.halfHeight = CONFIG.PLAYER_HALF_HEIGHT;
    this.jumpCount = 0;
    this.landedSpeed = 0;
  }

  get cameraUp() {
    return this.gravitySign;
  }

  spawnGround(world, spawn) {
    this.world = world;
    this.gravitySign = 1;
    this.roll = 0;
    this.energy = CONFIG.START_ENERGY;
    this.alive = true;
    this.grounded = true;
    this.vel.set(0, 0, 0);
    this.pitch = -0.06;
    this.yaw = Math.PI * 0.12;
    this.pos.set(spawn.x, spawn.top + 1 + this.halfHeight + EPS, spawn.z);
    this.bobPhase = 0;
    this.bobAmount = 0;
    this.stepDistance = 0;
  }

  spawnSky(world, x, z) {
    this.world = world;
    const top = world.topAt(Math.floor(x), Math.floor(z));
    const ceiling = top > 0 ? world.ceilingAt(Math.floor(x), Math.floor(z)) : -1;
    const fallbackTop = world.topAt(27, 27);
    const skyY = ceiling > 0 ? ceiling : CONFIG.MIRROR_Y - fallbackTop;
    this.gravitySign = -1;
    this.roll = Math.PI;
    this.energy = 58;
    this.alive = true;
    this.grounded = true;
    this.vel.set(0, 0, 0);
    this.pitch = 0.1;
    this.yaw = Math.PI * 0.12;
    this.pos.set(x, skyY - this.halfHeight - EPS, z);
    this.bobPhase = 0;
    this.bobAmount = 0;
    this.stepDistance = 0;
  }

  eyePosition() {
    return new THREE.Vector3(
      this.pos.x,
      this.pos.y + this.cameraUp * (CONFIG.EYE_OFFSET + Math.sin(this.bobPhase) * this.bobAmount * 0.035),
      this.pos.z,
    );
  }

  setGravity(sign, instant = false) {
    this.gravitySign = sign;
    if (instant) this.roll = sign < 0 ? Math.PI : 0;
  }

  flip() {
    if (!this.alive || this.energy < CONFIG.FLIP_COST) return false;
    this.energy -= CONFIG.FLIP_COST;
    this.gravitySign *= -1;
    this.vel.y = -this.gravitySign * 5.4;
    this.grounded = false;
    return true;
  }

  update(dt, world, input) {
    if (!this.alive) return;

    const g = this.gravitySign;
    const look = input.consumeLook();
    const sensitivity = 0.0023;
    this.yaw -= look.dx * sensitivity * g;
    this.pitch -= look.dy * sensitivity * g;
    this.pitch = Math.max(-1.46, Math.min(1.46, this.pitch));

    const targetRoll = g < 0 ? Math.PI : 0;
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 8.5);
    if (Math.abs(targetRoll - this.roll) < 0.0005) this.roll = targetRoll;

    const forwardInput = input.forwardAxis();
    const strafeInput = input.strafeAxis();
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    let wishX = forwardX * forwardInput + rightX * strafeInput;
    let wishZ = forwardZ * forwardInput + rightZ * strafeInput;
    const wishLength = Math.hypot(wishX, wishZ);
    if (wishLength > 1) {
      wishX /= wishLength;
      wishZ /= wishLength;
    }

    const maxSpeed = this.grounded ? CONFIG.WALK_SPEED : CONFIG.AIR_SPEED;
    const accel = this.grounded ? CONFIG.GROUND_ACCEL : CONFIG.AIR_ACCEL;
    this.vel.x = approach(this.vel.x, wishX * maxSpeed, accel * dt);
    this.vel.z = approach(this.vel.z, wishZ * maxSpeed, accel * dt);

    if (input.consumeJump() && this.grounded) {
      this.vel.y = g * CONFIG.JUMP_SPEED;
      this.grounded = false;
      this.jumpCount++;
    }

    this.vel.y -= g * CONFIG.GRAVITY * dt;
    this.vel.y = Math.max(-CONFIG.TERMINAL_VELOCITY, Math.min(CONFIG.TERMINAL_VELOCITY, this.vel.y));

    this.wasGrounded = this.grounded;
    this.grounded = false;
    this.moveAxis(world, 'x', this.vel.x * dt);
    this.moveAxis(world, 'z', this.vel.z * dt);
    this.moveAxis(world, 'y', this.vel.y * dt);

    if (this.grounded) {
      this.energy = Math.min(CONFIG.ENERGY_MAX, this.energy + CONFIG.ENERGY_REGEN * dt);
    }

    const horizontalSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded && horizontalSpeed > 0.2) {
      this.bobPhase += dt * horizontalSpeed * 2.2;
      this.bobAmount = Math.min(1, this.bobAmount + dt * 5);
      this.stepDistance += dt * horizontalSpeed;
    } else {
      this.bobAmount = Math.max(0, this.bobAmount - dt * 6);
    }

    if (this.pos.y < -6 || this.pos.y > 88) {
      this.alive = false;
    }
  }

  moveAxis(world, axis, amount) {
    if (amount === 0) return;
    const steps = Math.max(1, Math.ceil(Math.abs(amount) / 0.07));
    const step = amount / steps;
    for (let i = 0; i < steps; i++) {
      this.pos[axis] += step;
      if (!this.collides(world)) continue;
      this.pos[axis] -= step;
      if (axis === 'y') {
        if (Math.sign(step) === -this.gravitySign) {
          this.grounded = true;
          this.landedSpeed = Math.abs(this.vel.y);
        }
        this.vel.y = 0;
      } else {
        this.vel[axis] = 0;
      }
      break;
    }
  }

  collides(world) {
    const r = this.radius;
    const hh = this.halfHeight;
    const minX = Math.floor(this.pos.x - r + EPS);
    const maxX = Math.floor(this.pos.x + r - EPS);
    const minY = Math.floor(this.pos.y - hh + EPS);
    const maxY = Math.floor(this.pos.y + hh - EPS);
    const minZ = Math.floor(this.pos.z - r + EPS);
    const maxZ = Math.floor(this.pos.z + r - EPS);
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (world.isSolid(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  intersectsBlock(x, y, z) {
    return this.world.boxIntersectsBlock(this.pos, this.halfHeight, this.radius, x, y, z);
  }

  lookAt(x, y, z) {
    const eye = this.eyePosition();
    const dx = x - eye.x;
    const dy = y - eye.y;
    const dz = z - eye.z;
    const horizontal = Math.hypot(dx, dz);
    this.yaw = Math.atan2(-dx, -dz);
    this.pitch = Math.atan2(dy, horizontal) * this.gravitySign;
    this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch));
  }
}
