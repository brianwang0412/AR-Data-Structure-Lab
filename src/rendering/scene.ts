import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Scene, Structure, Position } from '../core/types';
import { isArray, isList } from '../core/types';
import { sequence } from '../domain/model';
import { teachingState } from '../teaching/session';
import { screenToNdc, segmentDistance } from '../interaction/mapping';
export interface Hit {
  structureId: string;
  nodeId?: string;
  edgeId?: string;
  index?: number;
  tokenId?: string;
}
interface Item {
  key: string;
  object: THREE.Object3D;
  label?: HTMLDivElement;
  position: THREE.Vector3;
  hit: Hit;
  radius: number;
  points?: THREE.Vector3[];
}
export class LabRenderer {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  private items: Item[] = [];
  private group = new THREE.Group();
  private sphere = new THREE.SphereGeometry(0.27, 16, 12);
  private box = new THREE.BoxGeometry(0.9, 0.9, 0.6);
  private cone = new THREE.ConeGeometry(0.09, 0.22, 8);
  private materials = new Map<string, THREE.MeshBasicMaterial>();
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private controls?: OrbitControls;
  private labels: HTMLDivElement;
  private signature = '';
  private width = 1;
  private height = 1;
  private animation = 0;
  private resizeObserver: ResizeObserver;
  private current: Scene | null = null;
  fps = 0;
  private frames = 0;
  private frameTime = performance.now();
  onContextLoss?: () => void;
  constructor(
    public host: HTMLElement,
    monitor = false,
  ) {
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setClearColor(0x000000, 0);
    host.append(this.renderer.domElement);
    this.renderer.domElement.className = 'webgl';
    this.labels = document.createElement('div');
    this.labels.className = 'labels';
    host.append(this.labels);
    this.camera.position.set(0, 0, 12);
    this.scene.add(this.group);
    if (monitor) {
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
    }
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.onContextLoss?.();
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.signature = '';
      if (this.current) this.update(this.current);
    });
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    this.loop();
  }
  private mat(color: string, wireframe = false) {
    const key = color + wireframe;
    let mat = this.materials.get(key);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: wireframe ? 0.65 : 0.9,
        wireframe,
        depthTest: false,
      });
      this.materials.set(key, mat);
    }
    return mat;
  }
  private clear() {
    for (const i of this.items) {
      i.label?.remove();
      if (i.object instanceof THREE.Line) {
        i.object.geometry.dispose();
        (i.object.material as THREE.Material).dispose();
      }
      if (i.object instanceof THREE.Sprite) {
        i.object.material.map?.dispose();
        i.object.material.dispose();
      }
    }
    this.items = [];
    this.group.clear();
  }
  update(state: Scene) {
    this.current = state;
    const signature = JSON.stringify([
      state.structures,
      state.tokens,
      state.selection,
      state.teaching,
    ]);
    if (signature === this.signature) return;
    this.signature = signature;
    this.clear();
    for (const s of state.structures) this.structure(s, state);
    for (const t of state.tokens)
      this.mesh(
        `token:${t.id}`,
        this.sphere,
        new THREE.Vector3(t.position.x, t.position.y, t.position.z),
        '#e7b7ff',
        `token ${t.label || '∅'}`,
        { structureId: '', tokenId: t.id },
        0.27,
      );
  }
  private mesh(
    key: string,
    geometry: THREE.BufferGeometry,
    p: THREE.Vector3,
    color: string,
    text: string,
    hit: Hit,
    radius: number,
    wire = false,
  ) {
    const obj = new THREE.Mesh(geometry, this.mat(color, wire));
    obj.position.copy(p);
    this.group.add(obj);
    const label = document.createElement('div');
    label.className = 'scene-label';
    label.textContent = text;
    this.labels.append(label);
    this.items.push({ key, object: obj, label, position: p, hit, radius });
    return obj;
  }
  private structure(s: Structure, state: Scene) {
    const base = new THREE.Vector3(s.position.x, s.position.y, s.position.z);
    const anchor = base.clone().add(new THREE.Vector3(0, 0.85, 0));
    this.mesh(
      `container:${s.id}`,
      this.box,
      anchor,
      '#31d9ed',
      `${s.name} · ${s.kind} ${isArray(s) ? `A${s.row} / Row ${s.row}` : ''} · ${s.size}/${s.capacity}`,
      { structureId: s.id },
      0.4,
      true,
    ).scale.set(2, 0.35, 0.3);
    const positions = new Map<string, THREE.Vector3>();
    const seq = sequence(s);
    if (isArray(s)) {
      for (let i = 0; i < s.capacity; i++) {
        const p = base.clone().add(new THREE.Vector3(i * 1.05, 0, 0));
        this.mesh(
          `slot:${s.id}:${i}`,
          this.box,
          p,
          '#29808d',
          `A${s.row}[${i}]${s.slots[i] === null ? ' · ∅' : ''}`,
          { structureId: s.id, index: i },
          0.45,
          true,
        );
        if (s.slots[i]) positions.set(s.slots[i]!, p);
      }
    } else if (s.kind === 'Stack' || s.kind === 'Queue') {
      seq.forEach((nid, i) =>
        positions.set(
          nid,
          base
            .clone()
            .add(
              s.kind === 'Stack'
                ? new THREE.Vector3(0, -i * 0.95, 0)
                : new THREE.Vector3(i * 1.1, 0, 0),
            ),
        ),
      );
    }
    for (const n of s.nodes) {
      const p =
        positions.get(n.id) ??
        base.clone().add(new THREE.Vector3(n.position.x, n.position.y, n.position.z));
      positions.set(n.id, p);
      const st = teachingState(state.teaching?.structureId === s.id ? state.teaching : null, n.id);
      const selected = state.selection?.nodeId === n.id;
      const color = selected
        ? '#ffffff'
        : st === 'Current'
          ? '#ffe270'
          : st === 'Frontier'
            ? '#52a3ff'
            : st === 'Backtracked'
              ? '#bb78ff'
              : st === 'Visited' || n.manualLit
                ? '#5aff9c'
                : '#53bac7';
      const i = seq.indexOf(n.id);
      const indicator =
        s.kind === 'Stack' && i === s.size - 1
          ? ' TOP'
          : s.kind === 'Queue'
            ? `${i === 0 ? ' FRONT' : ''}${i === s.size - 1 ? ' REAR' : ''}`
            : isList(s)
              ? `${i === 0 ? ' HEAD' : ''}${i === s.size - 1 ? ' TAIL' : ''}`
              : s.root === n.id
                ? ' ROOT'
                : '';
      this.mesh(
        n.id,
        this.sphere,
        p,
        color,
        `${n.label || '∅'}${n.value !== n.label ? ` = ${n.value}` : ''}${indicator}${n.staging ? ' [staging]' : ''} ${st === 'Default' ? '' : st}${n.manualLit ? ' ●' : ''}${n.note ? ` · ${n.note}` : ''}`,
        { structureId: s.id, nodeId: n.id, index: isArray(s) ? s.slots.indexOf(n.id) : undefined },
        0.3,
      );
    }
    for (const e of s.edges) {
      let a = positions.get(e.fromId),
        b = positions.get(e.toId);
      if (!a || !b) continue;
      a = a.clone();
      b = b.clone();
      const direction = b.clone().sub(a).normalize();
      a.addScaledVector(direction, 0.29);
      b.addScaledVector(direction, -0.29);
      let points: THREE.Vector3[];
      const opposite = s.edges.some((x) => x.fromId === e.toId && x.toId === e.fromId);
      const circular = s.kind === 'CircularList' && e.toId === s.order[0];
      if (e.fromId === e.toId) {
        points = new THREE.EllipseCurve(a.x, a.y + 0.35, 0.4, 0.45, 0, Math.PI * 2)
          .getPoints(32)
          .map((p) => new THREE.Vector3(p.x, p.y, a!.z));
      } else if (opposite || circular) {
        const mid = a.clone().add(b).multiplyScalar(0.5);
        mid.y += circular ? 0.8 : e.fromId < e.toId ? 0.3 : -0.3;
        points = new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(24);
      } else points = [a, b];
      const color =
        state.selection?.edgeId === e.id
          ? '#ffffff'
          : state.teaching?.edgeStates[e.id] === 'Backtracked'
            ? '#bb78ff'
            : e.manualLit
              ? '#5aff9c'
              : '#4baabb';
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({ color, depthTest: false }),
      );
      this.group.add(line);
      const midpoint = points[Math.floor(points.length / 2)].clone();
      const label = document.createElement('div');
      label.className = 'scene-label edge-label';
      label.textContent = [e.port, e.label, e.note, e.manualLit ? '●' : '']
        .filter(Boolean)
        .join(' · ');
      this.labels.append(label);
      this.items.push({
        key: e.id,
        object: line,
        label,
        position: midpoint,
        hit: { structureId: s.id, edgeId: e.id },
        radius: 0.1,
        points,
      });
      if (e.directed) {
        const tip = points.at(-1)!,
          prev = points.at(-2)!;
        const arrow = new THREE.Mesh(this.cone, this.mat(color));
        arrow.position.copy(tip);
        arrow.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          tip.clone().sub(prev).normalize(),
        );
        this.group.add(arrow);
      }
    }
  }
  project(p: Position | THREE.Vector3) {
    const q = new THREE.Vector3(p.x, p.y, p.z).project(this.camera);
    return { x: ((q.x + 1) * this.width) / 2, y: ((1 - q.y) * this.height) / 2 };
  }
  world(x: number, y: number) {
    const p = screenToNdc(x, y, this.width, this.height);
    this.ray.setFromCamera(new THREE.Vector2(p.x, p.y), this.camera);
    const out = new THREE.Vector3();
    return this.ray.ray.intersectPlane(this.plane, out)
      ? { x: out.x, y: out.y, z: out.z }
      : { x: 0, y: 0, z: 0 };
  }
  hit(x: number, y: number): Hit | null {
    const nodes = this.items
      .filter((i) => !i.points)
      .map((i) => ({
        i,
        d: Math.hypot(this.project(i.position).x - x, this.project(i.position).y - y),
      }))
      .filter((v) => v.d < (v.i.key.startsWith('slot') ? 28 : 24))
      .sort(
        (a, b) =>
          (a.i.hit.nodeId || a.i.hit.tokenId ? 0 : 1) -
            (b.i.hit.nodeId || b.i.hit.tokenId ? 0 : 1) || a.d - b.d,
      );
    if (nodes[0]) return nodes[0].i.hit;
    for (const i of this.items.filter((i) => i.points)) {
      const points = i.points!.map((p) => this.project(p));
      if (points.slice(1).some((p, k) => segmentDistance({ x, y }, points[k], p) < 10))
        return i.hit;
    }
    return null;
  }
  candidates() {
    return this.items
      .filter((i) => !i.points)
      .filter((i) => {
        const s = this.current?.structures.find((s) => s.id === i.hit.structureId);
        if (!s) return false;
        if (isArray(s)) return i.key.startsWith('slot:');
        if (s.kind === 'Stack' || s.kind === 'Queue')
          return s.size ? i.hit.nodeId === sequence(s).at(-1) : i.key.startsWith('container:');
        return i.hit.nodeId || (!s.size && i.key.startsWith('container:'));
      })
      .map((i) => {
        const s = this.current!.structures.find((s) => s.id === i.hit.structureId)!;
        return {
          id: i.key,
          ...this.project(i.position),
          valid: true,
          ...i.hit,
          index: isList(s) && i.hit.nodeId ? s.order.indexOf(i.hit.nodeId) + 1 : i.hit.index,
        };
      });
  }
  zoom(factor: number) {
    this.camera.position.z = Math.max(4, Math.min(60, this.camera.position.z * factor));
    this.camera.updateProjectionMatrix();
  }
  pan(x: number, y: number) {
    this.camera.position.x += x;
    this.camera.position.y += y;
  }
  setView(view: string) {
    const positions: Record<string, number[]> = {
      front: [0, 0, 12],
      side: [12, 0, 0],
      top: [0, 12, 0.01],
      perspective: [8, 6, 10],
    };
    this.camera.position.fromArray(positions[view] ?? positions.front);
    this.camera.lookAt(0, 0, 0);
    this.controls?.target.set(0, 0, 0);
  }
  private resize() {
    this.width = this.host.clientWidth || 1;
    this.height = this.host.clientHeight || 1;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(this.width, this.height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }
  private loop = () => {
    this.animation = requestAnimationFrame(this.loop);
    this.controls?.update();
    for (const item of this.items) {
      if (item.label) {
        const p = this.project(item.position);
        item.label.style.transform = `translate(${p.x}px,${p.y + 18}px) translate(-50%,0)`;
      }
    }
    this.renderer.render(this.scene, this.camera);
    this.frames++;
    if (performance.now() - this.frameTime >= 1000) {
      this.fps = (this.frames * 1000) / (performance.now() - this.frameTime);
      this.frames = 0;
      this.frameTime = performance.now();
    }
  };
  dispose() {
    cancelAnimationFrame(this.animation);
    this.resizeObserver.disconnect();
    this.controls?.dispose();
    this.clear();
    this.sphere.dispose();
    this.box.dispose();
    this.cone.dispose();
    this.materials.forEach((m) => m.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labels.remove();
  }
}
