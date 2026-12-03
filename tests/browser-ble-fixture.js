// Inject only into a browser test page before loading the production bundle.
// This simulates the Web Bluetooth boundary; it is never part of the web build.
(() => {
  const suffix = '-4f67-4f64-9b8d-773e7c341001';
  const uuid = n => `baea000${n}${suffix}`;
  const chars = new Map(), commands = [];
  let draft = false, points = 0;
  let lightMode='REMINDERS', touchFeedback='0';
  const patterns=['SOLID','RAINBOW','COLOR_WAVE','BREATHING','COMET','STATIC_GRADIENT','AURORA','PROGRESS'];
  const profiles={ B:['SOLID','60866e','00aaff','30','100','1','50'], R:['BREATHING','00b4ff','0064ff','30','100','1','0'] };
  class Characteristic extends EventTarget {
    constructor(id) { super(); this.uuid = id; this.value = new DataView(new ArrayBuffer(0)); }
    async startNotifications() {
      if (this.uuid === uuid(2)) setTimeout(status, 20);
      return this;
    }
    async stopNotifications() { return this; }
    async readValue() { return this.value; }
    async writeValueWithResponse(value) {
      const command = new TextDecoder().decode(value); commands.push(command);
      if (command === 'STATUS') { status(); return; }
      if (command === 'PING') { notify('PONG'); return; }
      if (command.startsWith('LED BASE ') || command.startsWith('LED REMIND ')) {
        profiles[command.startsWith('LED BASE ') ? 'B' : 'R']=command.split(' ').slice(2);
      }
      if (command.startsWith('LED MODE ')) lightMode=command.slice(9);
      if (command === 'LED OFF') lightMode='OFF';
      if (command.startsWith('LED TOUCH ')) touchFeedback=command.slice(10);
      if (command === 'CAL STATUS') { notify(draft ? 'CAL DRAFT' : 'CAL READY'); notify(`CAL POINTS ${points}`); return; }
      if (command === 'CAL START') { draft = true; points = 0; notify('OK CAL START'); return; }
      if (command === 'CAL ABORT') { draft = false; points = 0; notify('OK CAL ABORT'); return; }
      if (command.startsWith('CAL POINT ')) {
        notify('OK CAL POINT'); setTimeout(() => { points++; notify(command); }, 40); return;
      }
      if (command === 'CAL SAVE') { draft = false; notify('OK CAL SAVE'); return; }
      if (command.startsWith('RAW INTERVAL ')) { notify(`OK RAW ${command.slice(13)}`); return; }
      if (command === 'RAW ON') {
        notify('OK RAW ON');
        setTimeout(() => {
          notify('F,00001000', 5);
          for (let channel = 0; channel < 12; channel++) notify(`R,${channel},750,800,1`, 5);
        }, 30); return;
      }
      const parts = command.split(' ');
      notify(`OK ${parts.slice(0, ['CAL','LED','RAW'].includes(parts[0]) ? 2 : 1).join(' ')}`);
    }
  }
  for (let n=2; n<=5; n++) chars.set(uuid(n), new Characteristic(uuid(n)));
  function notify(message, characteristic = 2) {
    const target = chars.get(uuid(characteristic));
    const bytes = new TextEncoder().encode(message); target.value = new DataView(bytes.buffer);
    target.dispatchEvent(new Event('characteristicvaluechanged'));
  }
  function status() {
    for (const text of ['RHEA TEST V3','PROTO 1.1','ID AABBCCDDEEFF','MPR READY','LED DRY RUN','MMA OFF',draft ? 'CAL DRAFT' : 'CAL READY',`CAL POINTS ${points}`,'STATE 0x003','V,400,100,0','Q ESTIMATED','POSE 0','REMINDER 0','QUIET 1320 480']) notify(text);
    notify('LED CONFIG 1'); notify(`LED MODE ${lightMode}`); notify(`LED TOUCH ${touchFeedback}`);
    for (const [target,p] of Object.entries(profiles)) {
      notify(`LX ${target} ${patterns.indexOf(p[0])} ${p[3]} ${p[4]} ${p[5]} ${p[6]}`);
      notify(`LC ${target} ${p[1]} ${p[2]}`);
    }
  }
  const device = new EventTarget(); device.id = 'rhea-browser-test'; device.name = 'RHEA (Simulation)';
  for (const characteristic of chars.values()) characteristic.service = { uuid: uuid(1), device };
  device.gatt = {
    connected: false,
    async connect() { this.connected = true; return this; },
    disconnect() { this.connected = false; device.dispatchEvent(new Event('gattserverdisconnected')); },
    async getPrimaryService() { return { getCharacteristic: async id => chars.get(id) }; },
  };
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: {
    requestDevice: async () => device, getAvailability: async () => true,
  } });
  globalThis.RheaTestBottle = { notify, commands, drop: () => device.gatt.disconnect() };
})();
