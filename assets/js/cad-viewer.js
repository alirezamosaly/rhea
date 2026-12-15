const canvas = document.querySelector('#cad-canvas');
const status = document.querySelector('#cad-status');
const parts = document.querySelector('#cad-parts');
const gl = canvas.getContext('webgl', { antialias: true });
const names = {
  Flasche: ['Flaschenkörper', 'Behälter für das Wasser.'],
  LED_Ring_16B: ['LED-Ring', '16 Lichtpunkte für die Erinnerung.'],
  Lichtkopplung: ['Lichtkopplung', 'Leitet das Licht nach außen.'],
  Docking: ['Docking-Aufnahme', 'Nimmt das abnehmbare Elektronikmodul auf.'],
  Docking_Verschluss: ['Docking-Verschluss', 'Schließt die Aufnahme.'],
  Akkuhalter: ['Akkuhalter', 'Hält die Energieversorgung im Modul.'],
  Elektroden: ['Elektroden', 'Kapazitive Erfassung des Füllstands.'],
  LED: ['LED', 'Lichtquelle des Moduls.'],
  MMA: ['Bewegungssensor', 'Erkennt die Lage der Flasche.'],
  MPR: ['Touch-Controller', 'Liest die kapazitiven Elektroden.'],
  PCB: ['Leiterplatte', 'Verbindet die Elektronik.'],
  Widerstand: ['Widerstand', 'Bauteil der Schaltung.'],
  XIAO: ['Mikrocontroller', 'Steuert Sensorik und Verbindung.']
};
if (!gl) {
  status.textContent = '3D ist hier nicht verfügbar. Die Produktbilder bleiben nutzbar.';
  status.classList.add('cad-error');
  canvas.hidden = true;
} else {
  try {
    const response = await fetch('assets/images/website-paket/RHEA-Docking-Explosionsansicht.glb');
    if (!response.ok) throw new Error('CAD-Modell nicht erreichbar');
    const data = await response.arrayBuffer(), view = new DataView(data);
    const jsonLength = view.getUint32(12, true);
    const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, jsonLength)));
    const binaryOffset = 20 + jsonLength + 8;
    const source = (accessorId) => {
      const accessor = doc.accessors[accessorId], bufferView = doc.bufferViews[accessor.bufferView];
      const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type];
      const bytes = accessor.componentType === 5126 ? 4 : accessor.componentType === 5125 ? 4 : 2;
      const read = accessor.componentType === 5126 ? 'getFloat32' : accessor.componentType === 5125 ? 'getUint32' : 'getUint16';
      const offset = binaryOffset + (bufferView.byteOffset || 0) + (accessor.byteOffset || 0), stride = bufferView.byteStride || width * bytes;
      return Array.from({ length: accessor.count * width }, (_, i) => view[read](offset + Math.floor(i / width) * stride + i % width * bytes, true));
    };
    const shader = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec3 p,n; uniform vec3 shift; uniform vec4 spin; uniform float yaw,pitch,roll,zoom,aspect; varying vec3 normalView; void main(){vec3 q=spin.xyz;vec3 v=p+2.0*cross(q,cross(q,p)+spin.w*p)+shift;vec3 normal=n+2.0*cross(q,cross(q,n)+spin.w*n);float c=cos(yaw),s=sin(yaw);v=vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);normal=vec3(c*normal.x+s*normal.z,normal.y,-s*normal.x+c*normal.z);c=cos(pitch);s=sin(pitch);v=vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);normal=vec3(normal.x,c*normal.y-s*normal.z,s*normal.y+c*normal.z);c=cos(roll);s=sin(roll);v=vec3(c*v.x+s*v.y,-s*v.x+c*v.y,v.z);normalView=normalize(vec3(c*normal.x+s*normal.y,-s*normal.x+c*normal.y,normal.z));float z=zoom-v.z;gl_Position=vec4(v.x/z/aspect*2.7,v.y/z*2.7,(z-.1)/z,1.); }'));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, 'precision mediump float; uniform vec4 color; uniform vec3 emissive; varying vec3 normalView; vec3 toLinear(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));} vec3 toSrgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),c));} void main(){vec3 n=normalize(normalView);float hemi=.8+.2*n.y;float key=.85*max(dot(n,normalize(vec3(-.45,.75,.75))),0.);float fill=.4*max(dot(n,normalize(vec3(.7,.25,-.6))),0.);vec3 base=toLinear(color.rgb);float dark=1.-smoothstep(.08,.2,max(max(color.r,color.g),color.b));vec3 linearColor=(base*(hemi+key+fill)+vec3(.035)*dark+emissive)*1.3;vec3 mapped=linearColor/(vec3(1.)+linearColor*.24);gl_FragColor=vec4(clamp(toSrgb(mapped),0.,1.),color.a); }'));
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)); gl.useProgram(program);
    const nodes = doc.nodes.map((node, index) => ({ ...node, index })).filter(node => node.mesh !== undefined && names[node.name]);
    const clip = doc.animations?.find(animation => animation.name === 'Explosionsansicht');
    const channels = new Map(clip?.channels.map(channel => [channel.target.node + ':' + channel.target.path, source(clip.samplers[channel.sampler].output)]) || []);
    const sample = (index, path, fallback, progress) => { const values = channels.get(index + ':' + path); if (!values) return fallback; const width = fallback.length, frame = progress * (values.length / width - 1), low = Math.floor(frame), high = Math.min(low + 1, values.length / width - 1), blend = frame - low; return fallback.map((_, i) => values[low * width + i] * (1 - blend) + values[high * width + i] * blend); };
    const meshes = nodes.map(node => ({ node, draws: doc.meshes[node.mesh].primitives.map(primitive => {
      const positions = source(primitive.attributes.POSITION), normals = source(primitive.attributes.NORMAL), indices = source(primitive.indices);
      const make = (target, values, constructor) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, new constructor(values), gl.STATIC_DRAW); return b; };
      const material = doc.materials[primitive.material];
      return { p: make(gl.ARRAY_BUFFER, positions, Float32Array), n: make(gl.ARRAY_BUFFER, normals, Float32Array), i: make(gl.ELEMENT_ARRAY_BUFFER, indices, Uint16Array), count: indices.length, color: material?.pbrMetallicRoughness?.baseColorFactor || [0.65, 0.75, 0.76, 1], emissive: material?.emissiveFactor || [0, 0, 0] };
    }) }));
    let exploded = false, yaw = .35, pitch = .15, zoom = .36, clipPosition = 0;
    const visibleParts = new Set(nodes.map(node => node.name));
    const render = () => {
      canvas.width = canvas.clientWidth * devicePixelRatio; canvas.height = canvas.clientHeight * devicePixelRatio;
      gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.DEPTH_TEST); gl.clearColor(.91, .95, .94, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const aspect = canvas.width / canvas.height;
      gl.uniform1f(gl.getUniformLocation(program, 'yaw'), yaw); gl.uniform1f(gl.getUniformLocation(program, 'pitch'), pitch); gl.uniform1f(gl.getUniformLocation(program, 'roll'), aspect > 1.15 ? Math.PI * 5 / 12 : 0); gl.uniform1f(gl.getUniformLocation(program, 'zoom'), zoom); gl.uniform1f(gl.getUniformLocation(program, 'aspect'), aspect);
      for (const { node, draws } of meshes) {
        if (!visibleParts.has(node.name)) continue;
        const t = sample(node.index, 'translation', node.translation || [0, 0, 0], clipPosition);
        const parent = node.index >= 6 && node.index <= 12 ? sample(13, 'translation', [0, 0, 0], clipPosition) : [0, 0, 0];
        const spin = sample(node.index, 'rotation', [0, 0, 0, 1], clipPosition);
        gl.uniform3f(gl.getUniformLocation(program, 'shift'), t[0] + parent[0], t[1] + parent[1], t[2] + parent[2]);
        gl.uniform4f(gl.getUniformLocation(program, 'spin'), ...spin);
        for (const draw of draws) {
          for (const [attribute, buffer] of [['p', draw.p], ['n', draw.n]]) { const location = gl.getAttribLocation(program, attribute); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0); }
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, draw.i);
          const color = draw.color;
          gl.uniform4f(gl.getUniformLocation(program, 'color'), color[0], color[1], color[2], 1);
          gl.uniform3f(gl.getUniformLocation(program, 'emissive'), ...draw.emissive);
          gl.drawElements(gl.TRIANGLES, draw.count, gl.UNSIGNED_SHORT, 0);
        }
      }
    };
    for (const { node } of meshes) { const button = document.createElement('button'); button.type = 'button'; button.textContent = names[node.name][0]; button.setAttribute('aria-pressed', 'true'); button.addEventListener('click', () => { if (visibleParts.has(node.name)) visibleParts.delete(node.name); else visibleParts.add(node.name); button.setAttribute('aria-pressed', String(visibleParts.has(node.name))); status.textContent = `${names[node.name][0]} ${visibleParts.has(node.name) ? 'eingeblendet' : 'ausgeblendet'} · ${visibleParts.size} von ${meshes.length} Bauteilen sichtbar`; render(); }); parts.append(button); }
    let animationFrame;
    document.querySelector('#cad-explode').addEventListener('click', event => {
      if (!clip) { status.textContent = 'Der Clip „Explosionsansicht“ fehlt im CAD-Export.'; return; }
      exploded = !exploded; event.target.textContent = exploded ? 'Zusammensetzen' : 'Zerlegen';
      cancelAnimationFrame(animationFrame); const from = clipPosition, to = exploded ? 1 : 0, started = performance.now();
      const step = now => { const fraction = Math.min(1, (now - started) / 1200); clipPosition = from + (to - from) * fraction; zoom = .36 + .42 * clipPosition; render(); if (fraction < 1) animationFrame = requestAnimationFrame(step); };
      animationFrame = requestAnimationFrame(step);
    });
    let start; canvas.addEventListener('pointerdown', event => { start = [event.clientX, event.clientY]; canvas.setPointerCapture(event.pointerId); });
    canvas.addEventListener('pointermove', event => { if (!start) return; yaw += (event.clientX - start[0]) * .01; pitch += (event.clientY - start[1]) * .01; start = [event.clientX, event.clientY]; render(); });
    canvas.addEventListener('pointerup', () => { start = null; });
    canvas.addEventListener('wheel', event => { event.preventDefault(); zoom = Math.max(.22, Math.min(1.2, zoom + Math.sign(event.deltaY) * .025)); render(); }, { passive: false });
    canvas.addEventListener('keydown', event => { if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(event.key)) return; event.preventDefault(); if (event.key === '+') zoom = Math.max(.22, zoom - .025); else if (event.key === '-') zoom = Math.min(.8, zoom + .025); else if (event.key === 'ArrowLeft') yaw -= .12; else if (event.key === 'ArrowRight') yaw += .12; else pitch += event.key === 'ArrowUp' ? -.12 : .12; render(); });
    window.addEventListener('resize', render); status.textContent = 'Alle Bauteile sichtbar · Buttons zum Ein- oder Ausblenden wählen'; render();
  } catch (error) { canvas.hidden = true; status.classList.add('cad-error'); status.textContent = `3D nicht verfügbar: ${error.message}. Produktbilder bleiben nutzbar.`; }
}
