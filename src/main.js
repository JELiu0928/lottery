import './.font.css';
import './.style.css';
import * as THREE from 'three';
import gsap from 'gsap';
import { BALL_R } from './layout.js';
import { Physics } from './physics.js';
import { Sound } from './sound.js';
import { createBall } from './ball.js';
import { backdropIndex, backdrops, pick, theme } from './themes.js';
import { paintBackdrop } from './backdrop.js';
import { createDrum } from './drum.js';
import { createGround, createStudio } from './studio.js';
import { Confetti } from './confetti.js';

const $ = (s) => document.querySelector(s);
const area = $('.lotteryArea');
const hint = $('.hint');
const store = {
  get: (key) => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* 存不了就只是不能接續 */ } },
};

paintBackdrop($('.backdrop'), theme);
Object.entries(theme.css).forEach(([key, value]) => area.style.setProperty(`--${key}`, value));
$('.backdropBox').replaceChildren(...backdrops.map(({ name, fill }, i) => {
  const link = Object.assign(document.createElement('a'), { href: `?bg=${i + 1}`, textContent: `${i + 1} ${name}` });
  link.style.setProperty('--dot', fill[1]);
  if (i === backdropIndex) link.setAttribute('aria-current', 'true');
  return link;
}));

let saved = null;
try { saved = JSON.parse(store.get('lotteryDraw')); } catch { /* 沒套用過就用 config.js */ }
// 產票工具套用的號碼優先
const config = { ...window.LOTTERY_CONFIG, ...saved };
const { numbers = [], maxNumber = 39, drawKeys = ['Space'] } = config;
const total = numbers.length;
const sorted = numbers.slice().sort((a, b) => a - b);

const configError = () => {
  if (!total || total > 5) return '號碼要填 1 到 5 個';
  if (new Set(numbers).size !== total) return '號碼不能重複';
  if (numbers.some((n) => !Number.isInteger(n) || n < 1 || n > maxNumber)) return `號碼要在 1 到 ${maxNumber} 之間`;
  return '';
};

// 設定的號碼一改，舊進度就作廢
const signature = `${maxNumber}:${numbers.join(',')}`;
const loadCount = () => {
  const [sign, count] = (store.get('lotteryProgress') || '').split('|');
  return sign === signature ? Math.min(Number(count) || 0, total) : 0;
};
const saveCount = (count) => store.set('lotteryProgress', `${signature}|${count}`);

const run = async () => {
  const title = config.title || '大樂透開獎';
  document.title = title;
  $('.title').textContent = title;

  const error = configError();
  if (error) {
    hint.textContent = `config.js 設定有誤：${error}`;
    return;
  }

  const stage = $('.stage');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    hint.textContent = '這台電腦無法顯示 3D 畫面，請改用新版 Chrome 或換一台電腦';
    return;
  }
  await Promise.all([document.fonts.load('700 100px Fredoka', '0123456789'), document.fonts.load('400 100px Huninn', '抽獎')]);

  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.environment = createStudio(renderer);
  scene.environmentIntensity = 0.75;

  const light = new THREE.DirectionalLight('#fffaf5', 1.5);
  light.position.set(-3, 15, 11);
  light.target.position.set(3, 3, 0);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  Object.assign(light.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.03;
  light.shadow.radius = 7;
  scene.add(light, light.target);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  scene.add(camera);
  const machine = createDrum();
  scene.add(machine.group, createGround(machine.groundY));

  const sound = new Sound(store.get('lotteryMuted') === '1');
  const physics = new Physics((speed) => sound.hit(speed), machine.shape);
  const confetti = new Confetti(camera);

  // 開號碼時用一整片色塊蓋住機器，中間再疊一個淺色圓
  const createCover = (z, order) => {
    const cover = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    cover.position.z = z;
    cover.renderOrder = order;
    cover.visible = false;
    cover.scale.setScalar(0.001);
    camera.add(cover);
    return cover;
  };
  const cover = createCover(-7.6, 10);
  const spot = createCover(-7.5, 11);
  spot.material.color.set('#ffffff');
  spot.material.opacity = 0.5;
  const coverSize = () => Math.tan((camera.fov * Math.PI) / 360) * 7.6 * Math.hypot(1, camera.aspect) * 1.1;

  const list = $('.numberList');
  list.replaceChildren(...numbers.map(() => Object.assign(document.createElement('li'), { className: 'numberItem' })));

  const viewUp = new THREE.Vector3();
  const basePos = new THREE.Vector3();
  const baseTarget = new THREE.Vector3();
  const closeTarget = new THREE.Vector3();
  const look = new THREE.Vector3();
  const closePos = new THREE.Vector3();
  const focus = { t: 0 };
  const placeCamera = () => {
    const t = focus.t;
    const far = Math.max(1, 1.2 / camera.aspect);
    look.lerpVectors(baseTarget, closeTarget, t);
    camera.position.lerpVectors(basePos, closePos.set(0, 1 * far, 10 * far).add(closeTarget), t);
    camera.lookAt(look);
    camera.updateMatrixWorld();
  };
  const style = theme.ball;
  let count = 0;
  let isBusy = false;
  let timeline = null;
  const balls = new Map();
  const bodies = new Map();

  const inView = (x, y, distance) => camera.localToWorld(new THREE.Vector3(x, y, -distance));
  const facing = (position) => {
    const helper = new THREE.Object3D();
    helper.position.copy(position);
    helper.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    helper.lookAt(camera.position);
    return helper.quaternion.clone();
  };

  const updateText = () => {
    [...list.children].forEach((li, i) => {
      li.textContent = i < count ? numbers[i] : '';
      li.classList.toggle('isDrawn', i < count);
    });
    if (count >= total) hint.textContent = `${total} 顆號碼都開完了`;
    else if (isBusy) hint.textContent = `正在抽第 ${count + 1} 顆`;
    else hint.textContent = `按右下角「抽獎」或空白鍵，抽第 ${count + 1} 顆`;
    $('.drawBtn').disabled = isBusy || count >= total;
  };

  const rowPlace = (i) => {
    const half = Math.tan((camera.fov * Math.PI) / 360) * 6;
    const gap = Math.min(1.1, (half * camera.aspect * 1.8) / total);
    return { position: inView((i - (total - 1) / 2) * gap, -0.2, 6), scale: (gap * 0.44) / BALL_R };
  };

  const showFinal = (isInstant) => {
    area.classList.add('isShowing', 'isFinal');
    cover.material.color.set(theme.finalTint);
    cover.visible = true;
    timeline = gsap.timeline();
    timeline.to(cover.scale, { x: coverSize, y: coverSize, duration: 0.6, ease: 'power2.inOut' }, 0);
    sorted.forEach((number, i) => {
      const ball = balls.get(number);
      const { position, scale } = rowPlace(i);
      const from = ball.quaternion.clone();
      const to = facing(position);
      const turn = { t: 0 };
      const at = 0.1 + i * 0.12;
      ball.traverse((o) => { o.renderOrder = 20; });
      timeline
        .to(ball.position, { x: position.x, y: position.y, z: position.z, duration: 0.8, ease: 'power3.inOut' }, at)
        .to(ball.scale, { x: scale, y: scale, z: scale, duration: 1, ease: 'back.out(2.2)' }, at + 0.25)
        .to(turn, { t: 1, duration: 0.8, ease: 'power2.inOut', onUpdate: () => ball.quaternion.slerpQuaternions(from, to, turn.t) }, at);
    });
    if (isInstant) {
      timeline.progress(1);
      return;
    }
    timeline.call(() => {
      confetti.rain();
      sound.fanfare();
    }, [], 0.9);
  };

  const placeFinal = (time) => {
    cover.scale.setScalar(coverSize());
    sorted.forEach((number, i) => {
      const { position, scale } = rowPlace(i);
      const ball = balls.get(number);
      const hop = Math.abs(Math.sin(time * 2.6 - i * 0.5));
      ball.quaternion.copy(facing(position));
      ball.position.copy(position).addScaledVector(viewUp.set(0, 1, 0).applyQuaternion(camera.quaternion), hop * 0.12);
      const squash = (0.5 - hop) * 0.05;
      ball.scale.set(scale * (1 + squash), scale * (1 - squash), scale * (1 + squash));
    });
  };

  const setup = () => {
    timeline?.kill();
    confetti.stop();
    balls.forEach((ball) => {
      machine.group.remove(ball);
      ball.material.dispose();
    });
    balls.clear();
    bodies.clear();
    physics.bodies = [];
    physics.blow = 0;
    sound.setWind(0);
    sound.setRoll(0);
    focus.t = 0;
    placeCamera();
    [cover, spot].forEach((mesh) => {
      mesh.visible = false;
      mesh.scale.setScalar(0.001);
    });
    area.classList.remove('isShowing', 'isFinal', 'isZoom');
    isBusy = false;
    count = loadCount();

    for (let n = 1; n <= maxNumber; n++) {
      const ball = createBall(n, style);
      balls.set(n, ball);
      machine.group.add(ball);
      const slot = numbers.indexOf(n);
      if (slot >= 0 && slot < count) {
        ball.position.copy(machine.slot(slot));
        ball.quaternion.copy(facing(ball.position));
        continue;
      }
      ball.position.copy(machine.spawn(n, maxNumber));
      ball.quaternion.random();
      bodies.set(n, physics.add(ball));
    }
    // 先算幾秒讓球落定，開頁面時球就已經堆好
    const { onHit } = physics;
    physics.onHit = () => {};
    for (let i = 0; i < 500; i++) physics.step(1 / 120);
    physics.onHit = onHit;

    updateText();
    if (count >= total) showFinal(true);
  };

  const roll = new THREE.Quaternion();
  const axis = new THREE.Vector3();
  const moveRolling = (ball, next) => {
    axis.subVectors(next, ball.position);
    const length = axis.length();
    if (length > 0.0001) ball.quaternion.premultiply(roll.setFromAxisAngle(axis.set(axis.z, 0, -axis.x).normalize(), length / BALL_R));
    ball.position.copy(next);
  };

  const draw = () => {
    if (isBusy || count >= total) return;
    isBusy = true;
    sound.start();
    sound.press();
    updateText();

    const index = count;
    const number = numbers[index];
    const ball = balls.get(number);
    const body = bodies.get(number);
    const slot = machine.slot(index);
    closeTarget.copy(machine.drop);
    const hero = inView(0, 0, 6);
    const air = { blow: 0 };
    const applyAir = () => {
      physics.blow = air.blow;
      sound.setWind(air.blow);
    };
    const exit = { t: 0 };
    const tray = { t: 0 };
    const turn = { t: 0 };
    let path;
    let from;
    let to;
    const applyTurn = () => from && ball.quaternion.slerpQuaternions(from, to, turn.t);

    timeline = gsap.timeline({
      onComplete: () => {
        isBusy = false;
        updateText();
        if (count >= total) showFinal(false);
      },
    });

    // 出球路線比較長的機器，後面的動作整段往後延
    const late = (t) => t + machine.exitTime - 1.15;
    // 球滾到定位之後的動作，再加上滾動多出來的時間
    const done = (t) => late(t) + machine.rollTime - 1.1;
    timeline
      .to(air, { blow: 1, duration: 0.7, ease: 'power2.in', onUpdate: applyAir }, 0.1)
      .to(air, { blow: 0.55, duration: 0.8, onUpdate: applyAir }, 4)
      .call(() => {
        body.held = true;
        body.v.set(0, 0, 0);
        path = new THREE.CatmullRomCurve3(machine.exitPath(ball.position.clone()), false, 'centripetal');
      }, [], 4.5)
      .to(exit, { t: 1, duration: machine.exitTime, ease: 'power1.inOut', onUpdate: () => path && moveRolling(ball, path.getPointAt(exit.t)) }, 4.51)
      .call(() => {
        physics.remove(body);
        sound.pop();
        sound.setRoll(1);
      }, [], late(5.4))
      .to(air, { blow: 0, duration: 1.2, onUpdate: applyAir }, late(5.4))
      .to(focus, { t: 1, duration: 1, ease: 'power2.inOut', onUpdate: placeCamera }, late(5))
      .call(() => area.classList.add('isZoom'), [], late(5))
      .to(focus, { t: 0, duration: 0.45, ease: 'power2.in', onUpdate: placeCamera }, done(6.85))
      .to(tray, { t: 1, duration: machine.rollTime, ease: 'power1.in', onUpdate: () => {
        moveRolling(ball, machine.trayAt(index, tray.t));
        closeTarget.copy(ball.position);
        placeCamera();
      } }, late(5.67))
      .call(() => {
        sound.setRoll(0);
        sound.hit(9);
      }, [], done(6.77))
      .call(() => {
        from = ball.quaternion.clone();
        to = camera.quaternion.clone();
        area.classList.add('isShowing');
        ball.traverse((o) => { o.renderOrder = 20; });
        cover.material.color.set(pick(style.tints, number));
        cover.visible = spot.visible = true;
      }, [], done(6.85))
      .to(ball.position, { y: (slot.y + hero.y) / 2, z: 7, duration: 0.35, ease: 'power2.in' }, done(6.86))
      .to(ball.position, { x: hero.x, y: hero.y, z: hero.z, duration: 0.5, ease: 'power3.out' }, done(7.21))
      .to(ball.scale, { x: 2.3, y: 2.3, z: 2.3, duration: 1.1, ease: 'elastic.out(1, .45)' }, done(7.15))
      .to(turn, { t: 1, duration: 0.8, ease: 'power3.out', onUpdate: applyTurn }, done(6.86))
      .to(cover.scale, { x: coverSize, y: coverSize, duration: 0.5, ease: 'power2.in' }, done(6.9))
      .to(spot.scale, { x: 1.62, y: 1.62, duration: 0.9, ease: 'elastic.out(1, .5)' }, done(7.35))
      .call(() => {
        count = index + 1;
        saveCount(count);
        updateText();
        hint.textContent = `第 ${count} 顆：${number}`;
        confetti.pop();
        sound.reveal(index);
      }, [], done(7.4))
      .to(ball.scale, { x: 2.42, y: 2.18, duration: 0.14, yoyo: true, repeat: 3, ease: 'sine.inOut' }, done(8.5))
      .call(() => {
        from = ball.quaternion.clone();
        to = facing(slot);
        area.classList.remove('isShowing', 'isZoom');
      }, [], done(9.45))
      .fromTo(turn, { t: 0 }, { t: 1, duration: 0.7, ease: 'power2.inOut', immediateRender: false, onUpdate: applyTurn }, done(9.5))
      .to(spot.scale, { x: 0.001, y: 0.001, duration: 0.3, ease: 'power2.in' }, done(9.4))
      .to(cover.scale, { x: 0.001, y: 0.001, duration: 0.5, ease: 'power2.out' }, done(9.5))
      .to(ball.position, { x: slot.x, y: slot.y, z: slot.z, duration: 0.7, ease: 'power2.inOut' }, done(9.5))
      .to(ball.scale, { x: 1, y: 1, z: 1, duration: 0.7, ease: 'power2.inOut' }, done(9.5))
      .call(() => {
        ball.traverse((o) => { o.renderOrder = 0; });
        cover.visible = spot.visible = false;
      }, [], done(10.2));
  };

  let ratio = Math.min(window.devicePixelRatio, 2);
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = area;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const isTall = camera.aspect < 1;
    const { x, wide, tall, zoom } = machine.view;
    const distance = 27.5 * zoom * Math.max(1, (isTall ? 1.3 : 1.12) / camera.aspect);
    // 直式畫面上方要留給標題和號碼列，機器往下放
    const target = isTall ? tall : wide;
    basePos.set(x, target + distance * 0.14, distance * 0.99);
    baseTarget.set(x, target, 0);
    camera.updateProjectionMatrix();
    placeCamera();
  };
  resize();
  setup();
  window.addEventListener('resize', resize);

  $('.drawBtn').addEventListener('click', draw);

  const resetBox = $('.resetBox');
  window.addEventListener('keydown', (e) => {
    if (!drawKeys.includes(e.code) || resetBox.open || e.target.closest?.('button')) return;
    e.preventDefault();
    if (!e.repeat) draw();
  });

  const soundBtn = $('.soundBtn');
  const updateSound = () => { soundBtn.textContent = sound.muted ? '開啟音效' : '關閉音效'; };
  updateSound();
  soundBtn.addEventListener('click', () => {
    sound.setMuted(!sound.muted);
    store.set('lotteryMuted', sound.muted ? '1' : '0');
    updateSound();
  });
  $('.fullBtn').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  });
  document.addEventListener('fullscreenchange', () => { $('.fullBtn').textContent = document.fullscreenElement ? '離開全螢幕' : '全螢幕'; });
  $('.resetBtn').addEventListener('click', () => {
    resetBox.returnValue = '';
    resetBox.showModal();
  });
  resetBox.addEventListener('close', () => {
    document.activeElement?.blur();
    if (resetBox.returnValue !== 'reset') return;
    saveCount(0);
    setup();
  });
  // 滑鼠點過工具鈕後焦點要放掉，不然主持人按空白鍵會變成再按一次工具鈕
  $('.toolBox').addEventListener('click', (e) => {
    if (e.detail) e.target.blur();
  });

  let last = performance.now();
  let slow = 0;
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const raw = (now - last) / 1000;
    last = now;
    const dt = Math.min(raw, 0.05);
    physics.update(dt);
    confetti.update(dt);
    const isOver = count >= total;
    machine.update(now / 1000, physics.blow);
    if (area.classList.contains('isFinal') && !timeline.isActive()) placeFinal(now / 1000);
    // 現場電腦跑不動時自動降解析度，優先維持順暢
    slow = raw > 0.026 && raw < 0.5 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 60 && ratio > 0.7) {
      ratio = Math.max(0.7, ratio * 0.8);
      slow = 0;
      resize();
    }
    renderer.render(scene, camera);
  });
};

run();
