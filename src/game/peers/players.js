import { pilots } from '../../shared/pilots.js';
import * as T from 'three';
import { createRunner } from '../character/runner.js';
import { createAnimator } from '../character/poses.js';
import { angleDelta, damp } from '../controls/movement.js';
import { continuesJump } from './presence.js';

// Remote poses are advisory. They never control the local player, collisions or links.
export function createPlayers({ compact, invalidate, canStand }) {
  const root = new T.Group();
  const slots = [];
  let peers = new Map();
  const limit = compact ? 3 : 6;
  function slot() {
    const actor = createRunner({ compact: true, invalidate });
    const name = document.createElement('canvas');
    name.width = 384;
    name.height = 86;
    const map = new T.CanvasTexture(name);
    map.colorSpace = T.SRGBColorSpace;
    const plate = new T.Sprite(
      new T.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
    );
    plate.scale.set(1.46, 0.327, 1);
    const marker = new T.Mesh(
      new T.RingGeometry(0.44, 0.475, 24),
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.8 })
    );
    marker.rotation.x = -Math.PI / 2;
    const group = new T.Group();
    group.add(actor.root, plate, marker);
    root.add(group);
    const pose = { travelling: true, cycle: 0, landing: 0, grounded: true, y: 0, speed: 0 };
    const item = {
      actor,
      group,
      marker,
      plate,
      pose,
      animate: createAnimator(actor),
      name: name.getContext('2d'),
    };
    slots.push(item);
    return item;
  }
  function write(item, id, i, greeting) {
    const ctx = item.name;
    ctx.clearRect(0, 0, 384, 86);
    ctx.fillStyle = '#0a061dde';
    ctx.fillRect(4, 4, 376, 77);
    ctx.fillStyle = pilots[i].secondary;
    ctx.fillRect(4, 4, 9, 77);
    ctx.font = 'bold 39px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      greeting ? 'HELLO!' : pilots[i].name.toUpperCase() + ' / ' + id.slice(-3).toUpperCase(),
      195,
      56,
      340
    );
    item.plate.material.map.needsUpdate = true;
    item.marker.material.color.set(pilots[i].secondary);
    item.greeting = greeting;
  }
  function set(list) {
    const now = performance.now(),
      next = new Map();
    for (const peer of list) {
      if (peer.transit) continue;
      const last = peers.get(peer.id);
      if (canStand(peer.x, peer.z, peer.cyber)) {
        next.set(peer.id, { peer, at: now, departed: null });
      } else if (continuesJump(last, peer, now)) {
        // Other visitors can trigger snapshots without this peer moving.
        const still = last.peer.x === peer.x && last.peer.y === peer.y && last.peer.z === peer.z;
        next.set(peer.id, { peer, at: still ? last.at : now, departed: last.departed ?? now });
      }
    }
    peers = next;
    invalidate(0.62);
  }
  function update(player, dt, time, reduced) {
    root.visible = player.travelling && !player.falling && !player.flight;
    if (!root.visible) return 0;
    let index = 0;
    const now = performance.now();
    for (const { peer, at, departed } of peers.values()) {
      if (index >= limit) break;
      if (peer.area !== player.area || peer.cyber !== player.cyber) continue;
      if (departed != null && (now - at > 500 || now - departed > 1600)) continue;
      const item = slots[index] || slot();
      const { actor, group, pose, plate, marker } = item;
      const changed = item.id !== peer.id || item.role !== peer.role;
      const waving = peer.wave > 0.03;
      if (changed || item.greeting !== waving) write(item, peer.id, peer.role, waving);
      if (item.role !== peer.role) actor.setRole(pilots[peer.role]);
      item.id = peer.id;
      item.role = peer.role;
      // Shared spawns are set apart locally to keep the two silhouettes readable.
      let x = peer.x,
        z = peer.z;
      if (departed == null && Math.hypot(x - player.x, z - player.z) < 0.82) {
        const offset = (index % 2 ? -1 : 1) * (1 + Math.floor(index / 2) * 0.84);
        if (canStand(x + offset, z, peer.cyber)) x += offset;
        else if (canStand(x - offset, z, peer.cyber)) x -= offset;
      }
      if (changed || !group.visible || Math.hypot(x - pose.x, z - pose.z) > 4)
        Object.assign(pose, { x, y: peer.y, z, heading: peer.heading, cycle: 0, landing: 0 });
      group.visible = true;
      const px = pose.x,
        pz = pose.z,
        py = pose.y;
      pose.x = damp(px, x, 18, dt);
      pose.z = damp(pz, z, 18, dt);
      pose.y = damp(py, peer.y, 24, dt);
      pose.vy = (pose.y - py) / dt;
      pose.heading += angleDelta(pose.heading, peer.heading) * (1 - Math.exp(-dt * 18));
      pose.speed = damp(pose.speed, Math.min(8, Math.hypot(pose.x - px, pose.z - pz) / dt), 16, dt);
      pose.cycle += pose.speed * dt * 2.28;
      pose.landing = !pose.grounded && pose.y <= 0.04 ? 1 : Math.max(0, pose.landing - dt * 4.5);
      pose.grounded = pose.y <= 0.04;
      pose.wave = peer.wave || 0;
      pose.power = peer.power || 0;
      pose.powerPilot = peer.role;
      item.animate(pose, peer.role, dt, time, 0, reduced, 0);
      plate.position.set(pose.x, pose.y + 2.23, pose.z);
      marker.visible = departed == null && canStand(pose.x, pose.z, peer.cyber);
      marker.position.set(pose.x, 0.027, pose.z);
      marker.scale.setScalar(reduced ? 1 : 1 + pose.power * 2);
      index++;
    }
    for (let i = index; i < slots.length; i++) slots[i].group.visible = false;
    return index;
  }
  return {
    root,
    update,
    set,
    dispose() {
      for (const { actor, plate, marker } of slots) {
        actor.dispose();
        marker.geometry.dispose();
        marker.material.dispose();
        plate.material.map.dispose();
        plate.material.dispose();
      }
      slots.length = 0;
      peers.clear();
    },
  };
}
