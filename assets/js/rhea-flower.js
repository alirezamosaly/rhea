import { FLOWER_HATS, FLOWER_SKINS } from './flower-model.js';

const skins = Object.fromEntries(FLOWER_SKINS.map(item => [item.id, item]));
const hats = Object.fromEntries(FLOWER_HATS.map(item => [item.id, item]));

class RheaFlower extends HTMLElement {
  static get options() {
    return {
      skins: FLOWER_SKINS.map(({ id, label }) => ({ id, label })),
      hats: FLOWER_HATS.map(({ id, label }) => ({ id, label })),
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `
      <style>
      :host{display:block}:host([hidden]){display:none}
      .scene{height:100%;min-height:14rem;position:relative;overflow:hidden;border-radius:inherit;
        background:radial-gradient(ellipse at 50% 43%,#416448 0%,#263d35 40%,#182c2c 80%);
        isolation:isolate}
      .scene::before{content:'';position:absolute;inset:0;opacity:.36;background-image:radial-gradient(#dcffbb 1px,transparent 1.5px);background-size:27px 27px;mask-image:radial-gradient(#000,transparent 75%)}
      .ground{position:absolute;bottom:15%;left:50%;width:185px;height:20px;transform:translateX(-50%);background:#121c1d;border-radius:50%;opacity:.55}
      .plant{position:absolute;bottom:18%;left:50%;width:0;height:169px;transform-origin:50% 100%;
        transform:rotate(var(--lean)) scale(var(--growth));filter:saturate(var(--sat));transition:transform .65s cubic-bezier(.22,.85,.27,1.15),filter .65s}
      .stem{position:absolute;bottom:0;left:-9px;width:18px;height:100%;border-radius:100% 20% 45% 20%;background:linear-gradient(90deg,#39764b,#a1db71);transform:skewX(-5deg)}
      .leaf{position:absolute;bottom:32px;left:-68px;width:71px;height:36px;border-radius:100% 0 100% 0;background:linear-gradient(25deg,#378255,#9bdd74);transform-origin:100% 50%;transform:rotate(36deg);transition:transform .65s}
      .leaf.right{left:-3px;bottom:65px;transform-origin:0 50%;transform:scaleX(-1) rotate(34deg)}
      .dead .plant{opacity:.6}
      .dead .eye{width:12px;height:12px;background:linear-gradient(45deg,transparent 42%,#382533 43% 57%,transparent 58%),linear-gradient(-45deg,transparent 42%,#382533 43% 57%,transparent 58%)}
      .wilt .leaf{transform:rotate(-25deg)}
      .wilt .leaf.right{transform:scaleX(-1) rotate(-23deg)}
      .head{position:absolute;top:3px;left:0;width:0;height:0;transform:rotate(var(--tilt));transition:transform .65s}
      .petals{position:absolute}
      i{position:absolute;left:-21px;top:-76px;width:42px;height:64px;border-radius:50%;transform-origin:50% 76px;
        background:linear-gradient(var(--tip),var(--bloom) 75%);box-shadow:inset 0 0 0 1px #ffffff38}
      .pointed i{border-radius:100% 5% 90% 25%;width:48px;left:-24px}
      .face{position:absolute;left:-40px;top:-40px;width:80px;height:80px;border-radius:50%;
        background:radial-gradient(circle at 35% 22%,#ffffff89,transparent 55%),var(--face);box-shadow:inset 0 -7px #0001,0 3px 8px #0003}
      .eye{position:absolute;top:30px;width:7px;height:12px;border-radius:100%;background:#27202b;left:21px}
      .eye.other{left:52px}
      .cheek{position:absolute;width:13px;height:7px;top:44px;left:12px;background:#fb8588;border-radius:50%;opacity:.65}
      .cheek.other{left:55px}
      .mouth{position:absolute;left:30px;top:40px;width:20px;height:12px;border:3px solid #382533;border-top:0;border-radius:0 0 20px 20px}
      .wilt .mouth{top:48px;transform:rotate(180deg)}
      .wilt .eye{height:7px;top:35px}
      .zombie .petals{filter:hue-rotate(43deg) saturate(.72)}
      .zombie .face{background:radial-gradient(circle at 34% 24%,#d9ef9a,transparent 58%),#819c55}
      .zombie .eye.other{background:#e8f4b4;border:2px solid #34283a;transform:scale(1.35)}
      .zombie .mouth{translate:3px 1px;rotate:-13deg}
      .zombie .scar{position:absolute;left:11px;top:21px;width:13px;height:7px;rotate:-30deg;background:repeating-linear-gradient(90deg,transparent 0 3px,#58394a 3px 5px,transparent 5px 7px)}
      .zombie .scar::after{content:'';position:absolute;inset:3px 0 auto;border-top:1px solid #58394a}
      .cat .face::before,.cat .face::after{content:'';position:absolute;z-index:-1;top:-12px;width:29px;height:30px;background:linear-gradient(145deg,#fda9bd 25%,var(--face) 55%);clip-path:polygon(5% 0,100% 72%,0 100%)}
      .cat .face::before{left:1px}
      .cat .face::after{right:1px;scale:-1 1}
      .cat .face{isolation:isolate}
      .cat .nose{position:absolute;top:41px;left:36px;width:8px;height:6px;border-radius:4px;background:#60334a}
      .cat .whiskers{position:absolute;top:44px;left:4px;width:16px;height:9px;border-block:1px solid #54354a;rotate:8deg}
      .cat .whiskers.other{left:auto;right:4px;rotate:-8deg}
      .cat .eye{width:9px;background:#322336;border-right:2px solid #ed92a2}
      .cat .eye.other{left:50px}
      .hat{position:absolute;top:-105px;left:-34px;width:68px;height:64px;display:grid;place-items:center;transform:rotate(-14deg);filter:drop-shadow(0 3px 3px #0006);font-size:43px;line-height:1}
      .hat[data-hat=cowboy]::before,.hat[data-hat=wizard]::before,.hat[data-hat=cowboy]::after,.hat[data-hat=wizard]::after{content:'';position:absolute}
      .hat[data-hat=cowboy]::before{bottom:15px;width:48px;height:13px;border-radius:50%;background:#863e27;border-bottom:3px solid #5b2925}
      .hat[data-hat=cowboy]::after{bottom:22px;width:33px;height:22px;border-radius:45% 38% 18% 18%;background:#d78c4a;border-bottom:5px solid #733d2f}
      .hat[data-hat=wizard]::before{bottom:13px;width:58px;height:12px;border-radius:50%;background:#7655c3}
      .hat[data-hat=wizard]::after{bottom:18px;width:45px;height:36px;background:linear-gradient(#b893fc 65%,#513d9d 66%,#513d9d 83%,#b893fc 84%);clip-path:polygon(47% 0,74% 29%,64% 38%,96% 100%,0 100%)}
      .spark{position:absolute;left:50%;top:43%;width:0;height:0;pointer-events:none}
      .spark span{position:absolute;color:#e3ffa3;font:700 23px system-ui;animation:burst .8s ease-out both}
      .joy .face{animation:hop .48s ease-out}
      @keyframes hop{50%{transform:scale(1.13) rotate(-6deg)}}
      @keyframes burst{from{transform:translate(0,0) scale(.5);opacity:1}to{transform:translate(var(--x),var(--y)) scale(1.25);opacity:0}}
      @media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}.spark{display:none}}
      </style>
      <div class="scene" role="img"><div class="ground"></div><div class="plant">
      <div class="stem"></div><div class="leaf"></div><div class="leaf right"></div>
      <div class="head"><div class="petals"></div><div class="face"><b class="eye"></b><b class="eye other"></b><b class="cheek"></b><b class="cheek other"></b><b class="mouth"></b><span class="scar"></span><span class="nose"></span><span class="whiskers"></span><span class="whiskers other"></span></div><div class="hat"></div></div>
      </div><div class="spark"></div></div>`;
    this.scene = this.shadowRoot.querySelector('.scene');
    this.petals = this.shadowRoot.querySelector('.petals');
    this.hatNode = this.shadowRoot.querySelector('.hat');
    this.sparks = this.shadowRoot.querySelector('.spark');
    this.state = { vitality: 62, skin: 'daisy', hat: 'none', dead: false, zombie: false, cat: false };
    this.render();
  }

  setState(patch = {}) {
    const { vitality, skin, hat, dead, zombie, cat } = patch;
    if (typeof zombie === 'boolean') this.state.zombie = zombie;
    if (typeof cat === 'boolean') this.state.cat = cat;
    if (Number.isFinite(vitality)) this.state.vitality = Math.max(0, Math.min(100, vitality));
    if (typeof dead === 'boolean') this.state.dead = dead;
    if (Object.hasOwn(skins, skin)) this.state.skin = skin;
    if (Object.hasOwn(hats, hat)) this.state.hat = hat;
    this.render();
  }

  render() {
    const { vitality, skin, hat, dead, zombie, cat } = this.state;
    this.scene.classList.toggle('zombie', zombie);
    this.scene.classList.toggle('cat', cat);
    const palette = skins[skin];
    this.scene.classList.toggle('dead', dead);
    this.scene.classList.toggle('wilt', dead || vitality < 40);
    for (const [key, value] of Object.entries({
      growth: .76 + .28 * vitality / 100, lean: `${(100 - vitality) * .19}deg`,
      tilt: `${(100 - vitality) * .37 - 5}deg`, sat: .34 + .72 * vitality / 100,
      bloom: palette.bloom, tip: palette.tip, face: palette.face,
    })) this.scene.style.setProperty(`--${key}`, value);
    if (this.petals.dataset.skin !== skin) {
      this.petals.dataset.skin = skin;
      this.petals.classList.toggle('pointed', palette.shape === 'pointed');
      this.petals.replaceChildren(...Array.from({ length: palette.petals }, (_, index) => {
        const petal = document.createElement('i');
        petal.style.transform = `rotate(${index * 360 / palette.petals}deg)`;
        return petal;
      }));
    }
    this.hatNode.dataset.hat = hat;
    this.hatNode.textContent = ['cowboy', 'wizard'].includes(hat) ? '' : hats[hat].icon;
    this.scene.setAttribute('aria-label', `${palette.label} · ${dead ? 'verstorben' : vitality < 40 ? 'welk' : vitality < 72 ? 'wach' : 'kräftig'} · ${hats[hat].label}${zombie ? ' · Zombie-Filter' : ''}${cat ? ' · Katzengesicht' : ''}`);
  }

  celebrate() {
    if (this.state.dead) return;
    this.scene.classList.remove('joy');
    void this.scene.offsetWidth;
    this.scene.classList.add('joy');
    this.sparks.replaceChildren(...Array.from({ length: 8 }, (_, index) => {
      const spark = document.createElement('span');
      const angle = index * Math.PI / 4;
      spark.textContent = index % 2 ? '✦' : '·';
      spark.style.setProperty('--x', `${Math.cos(angle) * 111}px`);
      spark.style.setProperty('--y', `${Math.sin(angle) * 92}px`);
      return spark;
    }));
    clearTimeout(this.sparkTimer);
    this.sparkTimer = setTimeout(() => this.clearCelebration(), 850);
  }

  clearCelebration() {
    clearTimeout(this.sparkTimer);
    this.scene.classList.remove('joy');
    this.sparks.replaceChildren();
  }

  disconnectedCallback() {
    this.clearCelebration();
  }
}

customElements.define('rhea-flower', RheaFlower);
