// =====================================================
// ตั้งค่าการเชื่อมต่อ Supabase
// =====================================================
const SUPABASE_URL = 'https://eofpcszbmlzodtlrnpax.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_d6ZvYzF_ERjt9MoyLzR_LA_kLqsaZ4E';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// DOM Elements
const statusBar = document.getElementById('statusBar');
const deviceGreenhouseSelect = document.getElementById('deviceGreenhouse');
const sensorDeviceSelect = document.getElementById('sensorDevice');
const actuatorDeviceSelect = document.getElementById('actuatorDevice');
const sensorTableBody = document.getElementById('sensorTableBody');
const actuatorTableBody = document.getElementById('actuatorTableBody');

// อัปเดตตัวเลขข้างแถบเลื่อน Slider แบบเรียลไทม์
const sliders = [
  ['tempSlider', 'tempVal'],
  ['humSlider', 'humVal'],
  ['ldrSlider', 'ldrVal'],
  ['vrSlider', 'vrVal'],
  ['ledSlider', 'ledVal']
];
sliders.forEach(([sliderId, valId]) => {
  const slider = document.getElementById(sliderId);
  const label = document.getElementById(valId);
  slider.addEventListener('input', () => {
    label.textContent = slider.value;
  });
});

function setStatus(message, isError = false) {
  statusBar.textContent = message;
  statusBar.className = 'status-bar ' + (isError ? 'status-err' : 'status-ok');
}

function formatThaiTime(isoString) {
  return new Date(isoString).toLocaleString('th-TH');
}

// =====================================================
// 1. ดึงข้อมูลโรงเรือน (greenhouses) และอุปกรณ์ (devices)
// =====================================================
async function loadGreenhouses() {
  const { data, error } = await supabaseClient
    .from('greenhouses')
    .select('*')
    .order('greenhouse_id', { ascending: true });

  if (error) {
    setStatus('โหลดข้อมูลโรงเรือนไม่สำเร็จ: ' + error.message, true);
    return;
  }

  deviceGreenhouseSelect.innerHTML = '';
  if (data.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = '-- กรุณาเพิ่มโรงเรือนก่อน --';
    deviceGreenhouseSelect.appendChild(opt);
    return;
  }

  data.forEach((gh) => {
    const opt = document.createElement('option');
    opt.value = gh.greenhouse_id;
    opt.textContent = `#${gh.greenhouse_id} ${gh.name} (${gh.location})`;
    deviceGreenhouseSelect.appendChild(opt);
  });
}

async function loadDevices() {
  const { data, error } = await supabaseClient
    .from('devices')
    .select('device_id, device_name, device_type, greenhouses(name)')
    .order('device_id', { ascending: true });

  if (error) {
    setStatus('โหลดข้อมูลอุปกรณ์ไม่สำเร็จ: ' + error.message, true);
    return;
  }

  [sensorDeviceSelect, actuatorDeviceSelect].forEach((selectEl) => {
    selectEl.innerHTML = '';
    if (data.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '-- กรุณาเพิ่มอุปกรณ์ก่อน --';
      selectEl.appendChild(opt);
      return;
    }

    data.forEach((dev) => {
      const ghName = dev.greenhouses ? dev.greenhouses.name : '-';
      const opt = document.createElement('option');
      opt.value = dev.device_id;
      opt.textContent = `#${dev.device_id} ${dev.device_name} [${dev.device_type}] - ${ghName}`;
      selectEl.appendChild(opt);
    });
  });
}

// =====================================================
// 2. ดึงประวัติค่าเซนเซอร์และคำสั่งควบคุม (SELECT)
// =====================================================
async function loadSensorLogs() {
  const { data, error } = await supabaseClient
    .from('sensor_logs')
    .select('*, devices(device_name)')
    .order('log_id', { ascending: false })
    .limit(10);

  if (error) {
    setStatus('ดึง sensor_logs ไม่สำเร็จ: ' + error.message, true);
    return;
  }

  sensorTableBody.innerHTML = '';
  if (data.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 7;
    td.textContent = 'ยังไม่มีข้อมูลเซนเซอร์';
    tr.appendChild(td);
    sensorTableBody.appendChild(tr);
    return;
  }

  data.forEach((row) => {
    const tr = document.createElement('tr');
    const cells = [
      row.log_id,
      row.devices ? row.devices.device_name : `ID: ${row.device_id}`,
      row.temperature,
      row.humidity,
      row.ldr_value,
      row.vr_value,
      formatThaiTime(row.recorded_at)
    ];
    cells.forEach((val) => {
      const td = document.createElement('td');
      td.textContent = val;
      tr.appendChild(td);
    });
    sensorTableBody.appendChild(tr);
  });
}

async function loadActuatorLogs() {
  const { data, error } = await supabaseClient
    .from('actuator_logs')
    .select('*, devices(device_name)')
    .order('action_id', { ascending: false })
    .limit(10);

  if (error) {
    setStatus('ดึง actuator_logs ไม่สำเร็จ: ' + error.message, true);
    return;
  }

  actuatorTableBody.innerHTML = '';
  if (data.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.textContent = 'ยังไม่มีประวัติการสั่งงาน';
    tr.appendChild(td);
    actuatorTableBody.appendChild(tr);
    return;
  }

  data.forEach((row) => {
    const tr = document.createElement('tr');

    const tdId = document.createElement('td');
    tdId.textContent = row.action_id;

    const tdDev = document.createElement('td');
    tdDev.textContent = row.devices ? row.devices.device_name : `ID: ${row.device_id}`;

    const tdPump = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = 'badge ' + (row.pump_status ? 'badge-on' : 'badge-off');
    badge.textContent = row.pump_status ? 'ON (เปิด)' : 'OFF (ปิด)';
    tdPump.appendChild(badge);

    const tdLed = document.createElement('td');
    tdLed.textContent = `${row.led_brightness}%`;

    const tdNote = document.createElement('td');
    tdNote.textContent = row.command_note || '-';

    const tdTime = document.createElement('td');
    tdTime.textContent = formatThaiTime(row.created_at);

    tr.append(tdId, tdDev, tdPump, tdLed, tdNote, tdTime);
    actuatorTableBody.appendChild(tr);
  });
}

// =====================================================
// 3. จัดการ Event กดปุ่มส่งข้อมูล (INSERT)
// =====================================================
document.getElementById('greenhouseForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('ghName').value.trim();
  const location = document.getElementById('ghLocation').value.trim();

  const { error } = await supabaseClient
    .from('greenhouses')
    .insert([{ name, location }]);

  if (error) {
    setStatus('เพิ่มโรงเรือนไม่สำเร็จ: ' + error.message, true);
    return;
  }

  setStatus(`เพิ่มโรงเรือน "${name}" สำเร็จ!`);
  e.target.reset();
  await loadGreenhouses();
});

document.getElementById('deviceForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const greenhouse_id = Number(deviceGreenhouseSelect.value);
  const device_name = document.getElementById('deviceName').value.trim();
  const device_type = document.getElementById('deviceType').value;

  if (!greenhouse_id) {
    setStatus('กรุณาเพิ่มโรงเรือนก่อนเพิ่มอุปกรณ์', true);
    return;
  }

  const { error } = await supabaseClient
    .from('devices')
    .insert([{ greenhouse_id, device_name, device_type }]);

  if (error) {
    setStatus('เพิ่มอุปกรณ์ไม่สำเร็จ: ' + error.message, true);
    return;
  }

  setStatus(`เพิ่มอุปกรณ์ "${device_name}" สำเร็จ!`);
  e.target.reset();
  await loadDevices();
});

document.getElementById('sensorForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const device_id = Number(sensorDeviceSelect.value);
  if (!device_id) {
    setStatus('กรุณาเลือกอุปกรณ์เซนเซอร์ก่อนส่งค่า', true);
    return;
  }

  const payload = {
    device_id,
    temperature: Number(document.getElementById('tempSlider').value),
    humidity: Number(document.getElementById('humSlider').value),
    ldr_value: Number(document.getElementById('ldrSlider').value),
    vr_value: Number(document.getElementById('vrSlider').value)
  };

  const { error } = await supabaseClient
    .from('sensor_logs')
    .insert([payload]);

  if (error) {
    setStatus('ส่งค่าเซนเซอร์ไม่สำเร็จ: ' + error.message, true);
    return;
  }

  setStatus('ส่งค่าเซนเซอร์เข้าตาราง sensor_logs สำเร็จ! (201 Created)');
  await loadSensorLogs();
});

document.getElementById('actuatorForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const device_id = Number(actuatorDeviceSelect.value);
  if (!device_id) {
    setStatus('กรุณาเลือกอุปกรณ์ควบคุมก่อนสั่งงาน', true);
    return;
  }

  const payload = {
    device_id,
    pump_status: document.getElementById('pumpStatus').value === 'true',
    led_brightness: Number(document.getElementById('ledSlider').value),
    command_note: document.getElementById('commandNote').value.trim()
  };

  const { error } = await supabaseClient
    .from('actuator_logs')
    .insert([payload]);

  if (error) {
    setStatus('บันทึกคำสั่งควบคุมไม่สำเร็จ: ' + error.message, true);
    return;
  }

  setStatus('ส่งคำสั่งควบคุมลง actuator_logs สำเร็จ! (201 Created)');
  document.getElementById('commandNote').value = '';
  await loadActuatorLogs();
});

// =====================================================
// เริ่มต้นโหลดข้อมูลทั้งหมดเมื่อเปิดหน้าเว็บ
// =====================================================
async function init() {
  try {
    await loadGreenhouses();
    await loadDevices();
    await loadSensorLogs();
    await loadActuatorLogs();
    setStatus('เชื่อมต่อ Supabase สำเร็จ! พร้อมจำลองการทำงานของ ESP32');
  } catch (err) {
    setStatus('เชื่อมต่อไม่สำเร็จ: ' + err.message, true);
  }
}

init();