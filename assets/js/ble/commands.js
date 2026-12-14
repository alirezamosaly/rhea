export function expectedReply(command, message) {
  if (message.type === 'firmware-error') {
    return !['ERR EVENT OVERFLOW', 'ERR EVENT BUFFER'].includes(message.text);
  }
  const replies = { PING: 'PONG', STATUS: 'RHEA TEST V3', STATE: null, VOLUME: null, DIAG: null, 'CAL STATUS': null };
  if (command === 'STATE') return message.type === 'state';
  if (command === 'VOLUME') return message.type === 'volume';
  if (command === 'DIAG') return message.text.startsWith('HEAP ');
  if (command === 'CAL STATUS') return message.type === 'calibration';
  if (command.startsWith('CAL READ ')) return message.type === 'calibration-sample' &&
    command === `CAL READ ${message.volumeMl} ${message.channel}`;
  if (Object.hasOwn(replies, command)) return message.text === replies[command];
  const expected = command.startsWith('RAW INTERVAL ') ? `OK RAW ${command.slice(13)}` :
    command.startsWith('LED FX ') ? 'OK LED FX' : command.startsWith('LED RGB ') ? 'OK LED RGB' : command.startsWith('LED BRIGHT ') ? 'OK LED BRIGHT' :
    command.startsWith('CAL POINT ') ? 'OK CAL POINT' :
    command.startsWith('FILTER ') ? `OK FILTER ${command.slice(7).split(' ')[0]}` :
    `OK ${command.split(' ').slice(0, command.startsWith('CAL ') || command.startsWith('RAW ') || command.startsWith('LED ') ? 2 : 1).join(' ')}`;
  return message.type === 'command-response' && message.text === expected;
}

export function createCommandQueue(ble, timeoutMs = 5000) {
  let queue = Promise.resolve();
  let pending = null;
  let generation = 0;
  function send(command) {
    const token = generation;
    const task = queue.then(() => {
      if (token !== generation || !ble.isConnected()) throw new Error('Die Bluetooth-Verbindung wurde getrennt.');
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => finish(new Error(`Keine Firmwarebestätigung für ${command}.`)), timeoutMs);
        function finish(error, message) {
          if (pending?.finish !== finish) return;
          clearTimeout(timer); pending = null;
          if (error) reject(error); else resolve(message);
        }
        pending = { command, finish };
        Promise.resolve().then(() => ble.writeCommand(command)).catch(error => finish(error));
      });
    });
    queue = task.catch(() => {});
    return task;
  }
  function handle(message) {
    if (!pending || !expectedReply(pending.command, message)) return;
    pending.finish(message.type === 'firmware-error' ? new Error(message.text) : null, message);
  }
  function disconnect() {
    generation++;
    pending?.finish(new Error('Die Bluetooth-Verbindung wurde getrennt.'));
  }
  return { send, handle, disconnect };
}
