#include "runtime.h"
#include "hardware.h"
#include "transport.h"
#include "storage.h"
#include "config.h"
#include <Arduino.h>
#include <cstring>
#include <cstdio>
#include <cstdlib>
#include <cerrno>
#include <cmath>

namespace rhea {
namespace {
Storage storage;
ProcessingConfig config;
SignalProcessor processor;
CalibrationCapture capture;
Calibration draft{};
EventDetector detector;
Reminder reminder;
LightArbiter lights;
Measurement measurement{};
Estimate estimate{}, lastGood{};
MotionState motion{};
Model activeModel = Model::Analog;
char deviceId[13]{};
uint16_t touchMask = 0, capturingVolume = 0;
bool rawCapture = false, calibrating = false, capturing = false, verifyRequired = false;
bool previousAvailability = false, pendingEvent = false;
bool endpointCapture = false, endpointWet = false, motionStill = false;
BottleEvent unsavedEvent{};
uint32_t rawIntervalMs = RAW_CAPTURE_INTERVAL_MS, captureStarted = 0, motionStillSince = 0;
uint64_t uptimeMs = 0, clockBaseMs = 0;
uint32_t clockBaseEpoch = 0, lastTick = 0;

uint32_t epochNow() {
  return clockBaseEpoch ? clockBaseEpoch+uint32_t((uptimeMs-clockBaseMs)/1000) : 0;
}
void emitNumber(const char* label, unsigned long value) {
  char line[21]; snprintf(line, sizeof(line), "%s %lu", label, value); ble::emit(line);
}
void reportVolume() {
  char packet[21];
  const Estimate& shown = estimate.available ? estimate : lastGood;
  if (shown.available) {
    snprintf(packet, sizeof(packet), "V,%u,%u,%u", unsigned(lroundf(shown.volumeMl)),
      unsigned(lroundf(shown.uncertaintyMl)), estimate.available && !calibrating && !verifyRequired ? 0U : 1U);
    ble::emit(packet);
  } else ble::emit("V UNKNOWN");
  snprintf(packet, sizeof(packet), "Q %s", qualityName(estimate.quality)); ble::emit(packet);
  if (estimate.rangeOnly && !calibrating) {
    snprintf(packet,sizeof(packet),"RANGE %d %d",int(floorf(estimate.volumeMl-estimate.uncertaintyMl)),
      int(ceilf(estimate.volumeMl+estimate.uncertaintyMl)));
    ble::emit(packet);
  }
}
void reportCalibration() {
  if (calibrating) ble::emit(capturing ? "CAL CAPTURING" : "CAL DRAFT");
  else ble::emit(validateCalibration(storage.data().calibration, config) &&
      (storage.data().calibration.freeMode() || validateElectrodeCalibration(storage.data().electrodeCalibration, config)) ? "CAL READY" : "CAL REQUIRED");
  const auto& saved = storage.data().calibration;
  if (!calibrating && saved.count && !saved.freeMode()) emitNumber("CAL FULL", saved.points[saved.count-1].volumeMl);
  emitNumber("CAL POINTS", calibrating ? draft.count : storage.data().calibration.count);
  ble::emit(storage.data().electrodeCalibration.dryValid ? "CAL DRY READY" : "CAL DRY REQUIRED");
  ble::emit(storage.data().electrodeCalibration.wetValid ? "CAL WET READY" : "CAL WET REQUIRED");
}
void reportState() {
  char line[21]; snprintf(line, sizeof(line), "STATE 0x%03X", touchMask); ble::emit(line);
}
void reportLightProfile(char target, uint8_t pattern, uint8_t red, uint8_t green, uint8_t blue,
                        uint8_t red2, uint8_t green2, uint8_t blue2, uint8_t brightness,
                        uint8_t speed, uint8_t direction, uint8_t progress) {
  char line[21];
  snprintf(line,sizeof(line),"LX %c %u %u %u %u %u",target,pattern,brightness,speed,direction,progress); ble::emit(line);
  snprintf(line,sizeof(line),"LC %c %02x%02x%02x %02x%02x%02x",target,red,green,blue,red2,green2,blue2); ble::emit(line);
}
void reportStatus() {
  ble::emit(protocol::firmwareLabel); ble::emit("PROTO 1.1");
  ble::emit(activeModel == Model::Analog ? "MODEL ANALOG" : activeModel == Model::Binary ? "MODEL BINARY" : "MODEL COMBINED");
  char line[21]; snprintf(line, sizeof(line), "ID %s", deviceId); ble::emit(line);
  ble::emit(hardware::sensorReady() ? "MPR READY" : "MPR ERROR");
  ble::emit(ENABLE_LED_RING ? "LED HARDWARE ON" : "LED DRY RUN");
  ble::emit(ENABLE_MMA8451 ? (hardware::motionReady() ? "MMA READY" : "MMA ERROR") : "MMA OFF");
  if (!storage.data().motionReferenceValid) ble::emit("MOTION UNSET");
  else {
    const char* labels[] = {"MOTION X", "MOTION Y", "MOTION Z"};
    for (size_t axis = 0; axis < 3; ++axis) {
      char alignment[21];
      snprintf(alignment, sizeof(alignment), "%s %d", labels[axis], int(storage.data().motionReference[axis]));
      ble::emit(alignment);
    }
    ble::emit("MOTION READY");
  }
  emitNumber("LED COUNT", LED_COUNT);
  const auto& s = storage.data().settings;
  snprintf(line, sizeof(line), "RGB %u %u %u", s.red, s.green, s.blue); ble::emit(line);
  emitNumber("BRIGHT", s.brightness); ble::emit(s.ledOn ? "LED STATE ON" : "LED STATE OFF");
  ble::emit(s.automaticLights ? "LED AUTO ON" : "LED AUTO OFF");
  emitNumber("LED LIMIT", LED_BRIGHTNESS_LIMIT);
  ble::emit("LED CONFIG 1");
  ble::emit(s.ledOn ? "LED MODE CONTINUOUS" : s.automaticLights ? "LED MODE REMINDERS" : "LED MODE OFF");
  emitNumber("LED TILT", storage.tiltFeedback() ? 1 : 0);
  emitNumber("LED TOUCH",s.touchFeedback ? 1 : 0);
  for (const char target : {'T','H'}) {
    const auto light = target == 'T' ? storage.tiltLight() : storage.touchLight();
    snprintf(line,sizeof(line),"LS %c %02X%02X%02X %u",target,light.red,light.green,light.blue,light.brightness); ble::emit(line);
  }
  reportLightProfile('B',uint8_t(s.ledPattern),s.red,s.green,s.blue,s.secondaryRed,s.secondaryGreen,s.secondaryBlue,
                     s.brightness,s.effectSpeed,s.effectDirection,s.progress);
  const auto& p=s.reminderLight;
  reportLightProfile('R',p.pattern,p.red,p.green,p.blue,p.secondaryRed,p.secondaryGreen,p.secondaryBlue,p.brightness,p.speed,p.direction,p.progress);
  snprintf(line, sizeof(line), "RAW %s %lu", rawCapture ? "ON" : "OFF", (unsigned long)rawIntervalMs); ble::emit(line);
  emitNumber("SAMPLE", config.sampleIntervalMs);
  snprintf(line, sizeof(line), "FILTER %u %u", config.medianWindow, config.averageWindow); ble::emit(line);
  emitNumber("DEBOUNCE", config.debounceMs);
  uint8_t touch = 0, release = 0; hardware::touchThresholds(touch, release);
  snprintf(line, sizeof(line), "TOUCH %u %u", touch, release); ble::emit(line);
  ble::emit(storage.ready() ? "STORE READY" : "ERR STORAGE");
  if (storage.recoveredInvalidData()) ble::emit("WARN STORE RECOVERY");
  emitNumber("EVENTS", storage.data().eventCount);
  if (storage.data().eventGap) ble::emit("WARN EVENT GAP");
  emitNumber("GOAL", s.goalMl); emitNumber("REMINDER", s.reminderMinutes);
  snprintf(line, sizeof(line), "QUIET %u %u", s.quietStart, s.quietEnd); ble::emit(line);
  ble::emit(clockBaseEpoch ? "TIME SYNCED" : "TIME UNKNOWN");
  if (verifyRequired) ble::emit("WARN VERIFY SENSOR");
  reportCalibration(); reportVolume(); reportState();
}
bool number(const char* s, const char* prefix, long& result, long min, long max, int base = 10) {
  const size_t n = strlen(prefix);
  if (strncmp(s, prefix, n)) return false;
  const char* start = s+n;
  if (!*start || *start == ' ' || *start == '+') return false;
  errno = 0; char* end = nullptr; const long value = strtol(start, &end, base);
  if (errno || *end || value < min || value > max) return false;
  result = value; return true;
}
bool ledColor(const char* text, uint8_t& r, uint8_t& g, uint8_t& b) {
  if (strlen(text) != 6 || strspn(text, "0123456789abcdefABCDEF") != 6) return false;
  char part[3] = {text[0], text[1], 0}; r = uint8_t(strtoul(part,nullptr,16));
  part[0]=text[2]; part[1]=text[3]; g = uint8_t(strtoul(part,nullptr,16));
  part[0]=text[4]; part[1]=text[5]; b = uint8_t(strtoul(part,nullptr,16)); return true;
}
bool ledEffect(const char* text, UserSettings& settings) {
  char copy[100]{}; strncpy(copy,text,sizeof(copy)-1); char* save=nullptr;
  char* token=strtok_r(copy," ",&save); if (!token || strcmp(token,"LED")) return false;
  token=strtok_r(nullptr," ",&save); if (!token || (strcmp(token,"FX") && strcmp(token,"BASE") && strcmp(token,"REMIND"))) return false;
  token=strtok_r(nullptr," ",&save); if (!token) return false;
  struct Name { const char* name; UserSettings::LedPattern value; };
  const Name names[]={{"SOLID",UserSettings::LedPattern::Solid},{"RAINBOW",UserSettings::LedPattern::Rainbow},{"COLOR_WAVE",UserSettings::LedPattern::ColorWave},{"BREATHING",UserSettings::LedPattern::Breathing},{"COMET",UserSettings::LedPattern::Comet},{"STATIC_GRADIENT",UserSettings::LedPattern::StaticGradient},{"AURORA",UserSettings::LedPattern::Aurora},{"PROGRESS",UserSettings::LedPattern::Progress}};
  bool known=false; for (const auto& item:names) if (!strcmp(token,item.name)) { settings.ledPattern=item.value; known=true; }
  if (!known) return false;
  char* primary=strtok_r(nullptr," ",&save); char* secondary=strtok_r(nullptr," ",&save); char* bright=strtok_r(nullptr," ",&save); char* speed=strtok_r(nullptr," ",&save); char* direction=strtok_r(nullptr," ",&save); char* progress=strtok_r(nullptr," ",&save);
  if (!primary || !secondary || !bright || !speed || !direction || progress==nullptr && settings.ledPattern==UserSettings::LedPattern::Progress) return false;
  if (!ledColor(primary,settings.red,settings.green,settings.blue) || !ledColor(secondary,settings.secondaryRed,settings.secondaryGreen,settings.secondaryBlue)) return false;
  char* end=nullptr; long b=strtol(bright,&end,10); if (*end || b<0 || b>255) return false; long v=strtol(speed,&end,10); if (*end || v<1 || v>255) return false; long d=strtol(direction,&end,10); if (*end || (d!=0 && d!=1)) return false;
  settings.brightness=uint8_t(b); settings.effectSpeed=uint8_t(v); settings.effectDirection=uint8_t(d); settings.ledOn=true; settings.automaticLights=false;
  if (progress) { long p=strtol(progress,&end,10); if (*end || p<0 || p>100) return false; settings.progress=uint8_t(p); }
  if (strtok_r(nullptr," ",&save)) return false;
  return true;
}
bool numbers(const char* s, const char* prefix, long* values, size_t count) {
  const size_t n = strlen(prefix);
  if (strncmp(s, prefix, n)) return false;
  s += n;
  for (size_t i = 0; i < count; ++i) {
    if (!*s || *s == '+') return false;
    errno = 0; char* end = nullptr; const long value = strtol(s, &end, 10);
    if (errno || end == s) return false;
    values[i] = value;
    if (i+1 == count) return !*end;
    if (*end != ' ') return false;
    s = end; while (*s == ' ') ++s;
  }
  return false;
}
bool saveSettings(const UserSettings& s, const char* reply) {
  if (!storage.settings(s)) { ble::emit("ERR STORAGE"); return false; }
  ble::emit(reply); return true;
}
void abortCalibration(const char* response) {
  config.enabledMask = storage.data().calibration.channels();
  calibrating = capturing = endpointCapture = false; draft = Calibration{}; detector.reset(); processor.reset();
  lights.cancel(LightEffect::Calibration); ble::emit(response);
}
void handleCommand(const char* s) {
  long value = 0;
  if (!strcmp(s, "PING")) { ble::emit("PONG"); return; }
  if (!strcmp(s, "STATUS")) { reportStatus(); return; }
  if (!strcmp(s, "STATE")) { reportState(); return; }
  if (!strcmp(s, "VOLUME")) { reportVolume(); return; }
  if (!strcmp(s, "CAL STATUS")) { reportCalibration(); return; }
  long alignment[3]{};
  if (numbers(s, "MOTION ALIGN ", alignment, 3)) {
    if (calibrating || capturing || endpointCapture) { ble::emit("ERR MOTION STATE"); return; }
    for (long axis : alignment) if (axis < -2000 || axis > 2000) {
      ble::emit("ERR MOTION ALIGN"); return;
    }
    const float magnitudeSquared = float(alignment[0])*alignment[0] +
      float(alignment[1])*alignment[1] + float(alignment[2])*alignment[2];
    if (magnitudeSquared < 500.f*500 || magnitudeSquared > 1500.f*1500) {
      ble::emit("ERR MOTION ALIGN"); return;
    }
    if (!hardware::motionReady()) { ble::emit("ERR MOTION SENSOR"); return; }
    if (!storage.motionAlignment(int16_t(alignment[0]), int16_t(alignment[1]), int16_t(alignment[2]))) {
      ble::emit("ERR STORAGE"); return;
    }
    processor.reset(); detector.reset(); motionStill = false; motionStillSince = millis();
    ble::emit("OK MOTION"); return;
  }
  if (!strcmp(s, "MODEL ANALOG") || !strcmp(s, "MODEL BINARY") || !strcmp(s, "MODEL COMBINED")) {
    if (strcmp(s, "MODEL ANALOG")) { ble::emit("ERR MODEL TOUCH"); return; }
    activeModel = Model::Analog;
    detector.reset(); lastGood = Estimate{}; ble::emit("OK MODEL"); return;
  }
  if (!strcmp(s, "DIAG")) {
    emitNumber("HEAP", ESP.getFreeHeap()); emitNumber("MINHEAP", ESP.getMinFreeHeap());
    emitNumber("UPTIME", uint32_t(uptimeMs/1000));
    ble::emit(measurement.layoutWarning ? "LAYOUT WARN" : "LAYOUT NO WARNING");
    if (measurement.valid) ble::raw(measurement.raw);
    reportStatus(); return;
  }
  if (!strcmp(s, "RAW OFF")) { rawCapture = false; ble::emit("OK RAW OFF"); return; }
  if (!strcmp(s, "RAW ON")) {
    if (!hardware::sensorReady()) { ble::emit("ERR MPR NOT READY"); return; }
    rawCapture = true; ble::emit("OK RAW ON"); return;
  }
  if (number(s, "RAW INTERVAL ", value, 100, 60000)) {
    rawIntervalMs = value; emitNumber("OK RAW", value); return;
  }
  if (number(s, "SAMPLE ", value, 50, 1000)) {
    config.sampleIntervalMs = value; processor.reset(); detector.reset(); ble::emit("OK SAMPLE"); return;
  }
  if (number(s, "FILTER MEDIAN ", value, 1, 9)) {
    if (!(value % 2)) { ble::emit("ERR FILTER"); return; }
    config.medianWindow = uint8_t(value); processor.reset(); detector.reset(); ble::emit("OK FILTER MEDIAN"); return;
  }
  if (number(s, "FILTER AVERAGE ", value, 1, 10)) {
    config.averageWindow = uint8_t(value); processor.reset(); detector.reset(); ble::emit("OK FILTER AVERAGE"); return;
  }
  if (number(s, "DEBOUNCE ", value, 100, 1000)) {
    config.debounceMs = uint32_t(value); processor.reset(); detector.reset(); ble::emit("OK DEBOUNCE"); return;
  }
  long thresholds[2]{};
  if (numbers(s, "TOUCH ", thresholds, 2)) {
    if (thresholds[0] < 1 || thresholds[0] > 255 || thresholds[1] < 0 ||
        thresholds[1] > thresholds[0] || thresholds[1] > 255 ||
        !hardware::setTouchThresholds(uint8_t(thresholds[0]), uint8_t(thresholds[1]))) {
      ble::emit("ERR TOUCH"); return;
    }
    ble::emit("OK TOUCH"); return;
  }
  if (!strcmp(s, "CAL DRY") || !strcmp(s, "CAL WET")) {
    if (calibrating || capturing || endpointCapture) { ble::emit("ERR CAL STATE"); return; }
    if (!hardware::sensorReady()) { ble::emit("ERR MPR NOT READY"); return; }
    endpointWet = !strcmp(s, "CAL WET");
    endpointCapture = true; captureStarted = millis();
    capture.start(endpointWet ? protocol::capacityMl : 0);
    processor.reset(); detector.reset();
    ble::emit(endpointWet ? "OK CAL WET" : "OK CAL DRY"); return;
  }
  if (!strcmp(s, "CAL LIST")) {
    const Calibration& c = calibrating ? draft : storage.data().calibration;
    emitNumber("CAL MASK", c.freeMode() ? c.channels() : 0);
    for (size_t i=0; i<c.count; ++i) emitNumber("CAL ML", c.points[i].volumeMl);
    ble::emit("OK CAL LIST"); return;
  }
  long readPoint[2]{};
  if (numbers(s, "CAL READ ", readPoint, 2)) {
    const Calibration& c = calibrating ? draft : storage.data().calibration;
    const long ch = readPoint[1];
    if (ch >= 0 && ch < long(Channels) && (c.channels() & (1U << ch))) {
      for (size_t i=0; i<c.count; ++i) if (c.points[i].volumeMl == readPoint[0]) {
        const auto& pt = c.points[i];
        char line[21];
        snprintf(line,sizeof(line),"CP %03X%X %04X %04X %02X", unsigned(pt.volumeMl),unsigned(ch),
          unsigned(pt.filtered[ch]*16+.5f),unsigned(pt.baseline[ch]*16+.5f),unsigned(pt.noise*16+.5f));
        ble::emit(line); return;
      }
    }
    ble::emit("ERR CAL POINT"); return;
  }
  if (number(s,"CAL DROP ",value,0,protocol::capacityMl)) {
    if (!calibrating || !draft.freeMode() || capturing) { ble::emit("ERR CAL STATE"); return; }
    for (size_t i=0; i<draft.count; ++i) if (draft.points[i].volumeMl == value) {
      for (size_t j=i+1; j<draft.count; ++j) draft.points[j-1]=draft.points[j];
      --draft.count; ble::emit("OK CAL DROP"); return;
    }
    ble::emit("ERR CAL POINT"); return;
  }
  const bool freeMode = number(s,"CAL FREE ",value,1,4095);
  if (freeMode || !strcmp(s, "CAL START")) {
    if (pendingEvent) { ble::emit("ERR EVENT BUFFER"); return; }
    if (endpointCapture) { ble::emit("ERR CAL STATE"); return; }
    config.enabledMask = freeMode ? uint16_t(value) : 0xfff;
    draft = Calibration{}; draft.enabledMask = config.enabledMask | (freeMode ? Calibration::FreeMode : 0);
    if (freeMode && storage.data().calibration.enabledMask == draft.enabledMask) draft = storage.data().calibration;
    calibrating = true; capturing = false; processor.reset(); detector.reset(); ble::emit(freeMode ? "OK CAL FREE" : "OK CAL START"); return;
  }
  if (!strcmp(s, "CAL ABORT")) { abortCalibration("OK CAL ABORT"); return; }
  if (!strcmp(s, "CAL RESET")) {
    if (!storage.calibration(Calibration{}, ElectrodeCalibration{})) { ble::emit("ERR STORAGE"); return; }
    lastGood = Estimate{}; abortCalibration("OK CAL RESET"); return;
  }
  if (!strcmp(s, "CAL VERIFY")) {
    if (!estimate.available) { ble::emit("ERR CAL QUALITY"); return; }
    verifyRequired = false; detector.reset(); ble::emit("OK CAL VERIFY"); return;
  }
  if (number(s, "CAL POINT ", value, 0, protocol::capacityMl)) {
    if (!calibrating || capturing) { ble::emit("ERR CAL STATE"); return; }
    bool existing = false;
    for (size_t i=0; i<draft.count; ++i) existing |= value == draft.points[i].volumeMl;
    if ((!existing && draft.count >= MaxCalibrationPoints) || (!draft.freeMode() &&
        ((!draft.count && value != 0) || (draft.count && value < draft.points[draft.count-1].volumeMl)))) {
      ble::emit("ERR CAL ORDER"); return;
    }
    capturingVolume = uint16_t(value); capture.start(capturingVolume); captureStarted = millis(); capturing = true;
    ble::emit("OK CAL POINT"); return;
  }
  if (!strcmp(s, "CAL SAVE")) {
    if (!calibrating || capturing || !validateCalibration(draft, config)) { ble::emit("ERR CAL MODEL"); return; }
    if (draft.freeMode()) {
      ElectrodeCalibration empty{}; empty.enabledMask = config.enabledMask;
      if (!storage.calibration(draft, empty)) { ble::emit("ERR STORAGE"); return; }
      verifyRequired = false; lastGood = Estimate{}; abortCalibration("OK CAL SAVE"); return;
    }
    ElectrodeCalibration electrodes = storage.data().electrodeCalibration;
    electrodes.enabledMask = config.enabledMask;
    for (size_t p = 0; p < draft.count; ++p) {
      const auto& point = draft.points[p];
      if (point.volumeMl == 0) {
        electrodes.dryValid = true;
        for (size_t i = 0; i < Channels; ++i) {
          electrodes.dryFiltered[i] = point.filtered[i]; electrodes.noise[i] = point.noise;
        }
      }
      if (p + 1 == draft.count) {
        electrodes.wetValid = true;
        for (size_t i = 0; i < Channels; ++i) {
          electrodes.wetFiltered[i] = point.filtered[i]; electrodes.noise[i] = std::max(electrodes.noise[i], point.noise);
        }
      }
    }
    if (!validateElectrodeCalibration(electrodes, config)) { ble::emit("ERR CAL ELECTRODES"); return; }
    if (!storage.calibration(draft, electrodes)) { ble::emit("ERR STORAGE"); return; }
    verifyRequired = false; lastGood = Estimate{}; abortCalibration("OK CAL SAVE");
    return;
  }
  if (!strncmp(s, "TIME ", 5) && strlen(s) == 15 && strspn(s+5, "0123456789") == 10) {
    errno = 0; const unsigned long epoch = strtoul(s+5, nullptr, 10);
    if (!errno && epoch >= 1577836800UL && epoch <= 4102444800UL) {
      clockBaseEpoch = uint32_t(epoch); clockBaseMs = uptimeMs; ble::emit("OK TIME"); return;
    }
  }
  UserSettings settings = storage.data().settings;
  if (number(s, "ZONE ", value, -840, 840)) {
    if (settings.utcOffsetMinutes == value) ble::emit("OK ZONE");
    else { settings.utcOffsetMinutes = int16_t(value); saveSettings(settings, "OK ZONE"); } return;
  }
  if (number(s, "GOAL ", value, 250, 6000)) { settings.goalMl = uint16_t(value); saveSettings(settings, "OK GOAL"); return; }
  if (number(s, "REMINDER ", value, 0, 1440)) {
    settings.reminderMinutes = uint16_t(value); if (saveSettings(settings, "OK REMINDER")) reminder.drank(millis()); return;
  }
  if (number(s, "DRANK ", value, 1, 1000)) { reminder.drank(millis()); ble::emit("OK DRANK"); return; }
  if (!strncmp(s, "ACK ", 4) && strlen(s) == 12 && strspn(s+4, "0123456789ABCDEFabcdef") == 8) {
    const uint32_t id = strtoul(s+4, nullptr, 16);
    ble::emit(storage.acknowledge(id) ? "OK ACK" : "ERR ACK"); return;
  }
  if (!strcmp(s, "SYNC")) { emitNumber("EVENTS", storage.data().eventCount); ble::emit("OK SYNC"); return; }
  long values[3]{};
  if (numbers(s, "PROGRESS ", values, 2) && values[0] >= 18000 && values[0] <= 50000 && values[1] >= 0 && values[1] <= 100000) {
    if (!storage.progress(values[0], values[1])) { ble::emit("ERR STORAGE"); return; }
    ble::emit("OK PROGRESS"); return;
  }
  if (!strcmp(s, "LED OFF")) {
    settings.ledOn = false; settings.automaticLights = false;
    lights.cancel(LightEffect::Reminder);
    if (saveSettings(settings, "OK LED OFF") && !ENABLE_LED_RING) ble::emit("LED DRY RUN"); return;
  }
  if (!strncmp(s,"LED MODE ",9)) {
    if (!strcmp(s+9,"OFF")) { settings.ledOn=false; settings.automaticLights=false; }
    else if (!strcmp(s+9,"REMINDERS")) { settings.ledOn=false; settings.automaticLights=true; }
    else if (!strcmp(s+9,"CONTINUOUS")) { settings.ledOn=true; settings.automaticLights=true; }
    else { ble::emit("ERR LED MODE"); return; }
    if (saveSettings(settings,"OK LED MODE")) { lights.cancel(LightEffect::Reminder); }
    return;
  }
  if (number(s,"LED TILT ",value,0,1)) {
    ble::emit(storage.setTiltFeedback(value != 0) ? "OK LED TILT" : "ERR STORAGE");
    return;
  }
  if (number(s,"LED TOUCH ",value,0,1)) {
    settings.touchFeedback=value!=0;
    saveSettings(settings,"OK LED TOUCH");
    return;
  }
  for (const char* command : {"LED TCLR ", "LED HCLR "}) {
    const size_t prefixLength = strlen(command);
    if (strncmp(s,command,prefixLength)) continue;
    const char* color = s + prefixLength;
    if (strlen(color) < 8 || color[6] != ' ') { ble::emit("ERR LED COLOR"); return; }
    char hex[7]{}; memcpy(hex,color,6);
    Storage::SensorLight light{};
    char* end=nullptr; long brightness=strtol(color+7,&end,10);
    if (!ledColor(hex,light.red,light.green,light.blue) || *end || brightness < 0 || brightness > 255) { ble::emit("ERR LED COLOR"); return; }
    light.brightness=uint8_t(brightness);
    ble::emit(storage.setSensorLight(command[4]=='T',light) ? (command[4]=='T' ? "OK LED TCLR" : "OK LED HCLR") : "ERR STORAGE");
    return;
  }
  if (!strncmp(s,"LED BASE ",9) || !strncmp(s,"LED REMIND ",11)) {
    UserSettings parsed=settings;
    if (!ledEffect(s,parsed)) { ble::emit("ERR LED EFFECT"); return; }
    if (s[4]=='B') {
      parsed.ledOn=settings.ledOn; parsed.automaticLights=settings.automaticLights;
      saveSettings(parsed,"OK LED BASE");
    } else {
      auto& p=settings.reminderLight;
      p.pattern=uint8_t(parsed.ledPattern); p.red=parsed.red; p.green=parsed.green; p.blue=parsed.blue; p.brightness=parsed.brightness;
      p.secondaryRed=parsed.secondaryRed; p.secondaryGreen=parsed.secondaryGreen; p.secondaryBlue=parsed.secondaryBlue;
      p.speed=parsed.effectSpeed; p.direction=parsed.effectDirection; p.progress=parsed.progress;
      saveSettings(settings,"OK LED REMIND");
    }
    return;
  }
  if (!strncmp(s, "LED FX ", 7)) {
    if (!ledEffect(s, settings)) { ble::emit("ERR LED EFFECT"); return; }
    if (saveSettings(settings, "OK LED FX") && !ENABLE_LED_RING) ble::emit("LED DRY RUN"); return;
  }
  if (!strcmp(s, "LED AUTO")) {
    settings.ledOn = false; settings.automaticLights = true;
    if (saveSettings(settings, "OK LED AUTO") && !ENABLE_LED_RING) ble::emit("LED DRY RUN"); return;
  }
  if (number(s, "LED BRIGHT ", value, 0, 255)) {
    settings.brightness = uint8_t(value); if (saveSettings(settings, "OK LED BRIGHT") && !ENABLE_LED_RING) ble::emit("LED DRY RUN"); return;
  }
  if (numbers(s, "LED RGB ", values, 3)) {
    for (long channel : values) if (channel < 0 || channel > 255) { ble::emit("ERR RANGE 0..255"); return; }
    settings.red=uint8_t(values[0]); settings.green=uint8_t(values[1]); settings.blue=uint8_t(values[2]); settings.ledPattern=UserSettings::LedPattern::Solid; settings.ledOn=true; settings.automaticLights=false;
    if (saveSettings(settings, "OK LED RGB") && !ENABLE_LED_RING) ble::emit("LED DRY RUN"); return;
  }
  if (numbers(s, "QUIET ", values, 2) && values[0] >= 0 && values[0] < 1440 && values[1] >= 0 && values[1] < 1440) {
    settings.quietStart=uint16_t(values[0]); settings.quietEnd=uint16_t(values[1]); saveSettings(settings, "OK QUIET"); return;
  }
  if (!strncmp(s, "LED BRIGHT ", 11)) ble::emit("ERR RANGE 0..255");
  else if (!strncmp(s, "RAW INTERVAL ", 13)) ble::emit("ERR RAW INTERVAL");
  else ble::emit("ERR COMMAND");
}
void sample(uint32_t now) {
  const SensorFrame frame = hardware::sample(now);
  if (previousAvailability && !frame.available) {
    verifyRequired = true; ble::emit("MPR ERROR"); detector.reset();
    if (capturing) { capturing = false; ble::emit("ERR CAL SENSOR"); }
    if (endpointCapture) { endpointCapture = false; ble::emit("ERR CAL SENSOR"); }
  }
  if (!previousAvailability && frame.available) ble::emit("MPR READY");
  previousAvailability = frame.available;
  if (frame.available) {
    for (size_t i = 0; i < Channels; ++i) if ((frame.touchMask ^ touchMask) & (1U << i)) {
      char line[21]; snprintf(line, sizeof(line), "%u %s", unsigned(i), frame.touchMask & (1U << i) ? "touched" : "released"); ble::emit(line);
    }
    touchMask = frame.touchMask;
  }
  measurement = processor.update(frame, config);
  if (motion.available) {
    if (motion.orientation == Orientation::Moving) {
      motionStill = false;
      motionStillSince = now;
    } else if (!motionStill) {
      motionStill = true;
      motionStillSince = now;
    }
  }
  const bool motionSettled = !motion.available ||
    (motionStill && uint32_t(now-motionStillSince) >= config.motionSettlingMs);
  if (endpointCapture) {
    detector.reset();
    estimate = Estimate{}; estimate.quality = Quality::Unstable;
    if (uint32_t(now-captureStarted) > 30000) {
      endpointCapture = false; ble::emit("ERR CAL UNSTABLE"); return;
    }
    if (!measurement.stable || !motionSettled ||
        (motion.orientation != Orientation::Unknown && motion.orientation != Orientation::Upright)) {
      capture.start(endpointWet ? protocol::capacityMl : 0); return;
    }
    if (capture.add(measurement, config)) {
      CalibrationPoint point;
      if (!capture.finish(point, config)) { capture.start(endpointWet ? protocol::capacityMl : 0); return; }
      ElectrodeCalibration electrodes = storage.data().electrodeCalibration;
      electrodes.enabledMask = config.enabledMask;
      if (endpointWet) {
        electrodes.wetValid = true;
        for (size_t i = 0; i < Channels; ++i) {
          electrodes.wetFiltered[i] = point.filtered[i];
          electrodes.noise[i] = std::max(electrodes.noise[i], point.noise);
        }
      } else {
        electrodes.dryValid = true;
        for (size_t i = 0; i < Channels; ++i) {
          electrodes.dryFiltered[i] = point.filtered[i];
          electrodes.noise[i] = std::max(electrodes.noise[i], point.noise);
        }
      }
      if (!validateElectrodeCalibration(electrodes, config, false) ||
          (electrodes.dryValid && electrodes.wetValid &&
           !validateElectrodeCalibration(electrodes, config))) {
        endpointCapture = false; ble::emit("ERR CAL ELECTRODES"); return;
      }
      if (!storage.electrodeCalibration(electrodes)) {
        endpointCapture = false; ble::emit("ERR STORAGE"); return;
      }
      endpointCapture = false; processor.reset();
      ble::emit(endpointWet ? "CAL WET READY" : "CAL DRY READY");
    }
    return;
  }
  if (calibrating) {
    detector.reset();
    estimate = Estimate{}; estimate.quality = Quality::Unstable;
    if (!capturing) return;
    if (uint32_t(now-captureStarted) > 30000) { capturing = false; ble::emit("ERR CAL UNSTABLE"); return; }
    if (!measurement.stable || !motionSettled ||
        (motion.orientation != Orientation::Unknown && motion.orientation != Orientation::Upright)) {
      capture.start(capturingVolume); return;
    }
    if (capture.add(measurement, config)) {
      CalibrationPoint point;
      if (capture.finish(point, config)) {
        size_t index = 0;
        while (index < draft.count && draft.points[index].volumeMl < point.volumeMl) ++index;
        if (index == draft.count || draft.points[index].volumeMl != point.volumeMl) {
          for (size_t j=draft.count; j>index; --j) draft.points[j]=draft.points[j-1];
          ++draft.count;
        }
        draft.points[index] = point; capturing = false; emitNumber("CAL POINT", point.volumeMl);
      }
    }
    return;
  }
  if (!motionSettled) {
    estimate = Estimate{}; estimate.quality = Quality::Unstable;
  } else estimate = estimateVolume(measurement, storage.data().calibration,
      storage.data().electrodeCalibration, config, motion.orientation, activeModel);
  if (estimate.available) lastGood = estimate;
  if (!verifyRequired && !pendingEvent && storage.ready()) {
    BottleEvent event;
    if (detector.update(estimate, now, config, event)) {
      event.epochSeconds = epochNow();
      if (!storage.append(event)) { unsavedEvent = event; pendingEvent = true; ble::emit("ERR EVENT BUFFER"); }
    }
  }
}
void synchronizeEvents(uint32_t now) {
  static uint32_t last = 0;
  if (!ble::subscribed() || !storage.data().eventCount || uint32_t(now-last) < 2000) return;
  last = now;
  const auto& event = storage.data().events[0];
  char line[21]; snprintf(line, sizeof(line), "E,%08lX,%c,%u", (unsigned long)event.id,
    event.kind == EventKind::Removal ? 'U' : 'R', event.amountMl); ble::emit(line);
  snprintf(line, sizeof(line), "T,%08lX,%08lX", (unsigned long)event.id, (unsigned long)event.epochSeconds); ble::emit(line);
}
} // namespace
void begin() {
  Serial.begin(115200);
  const uint64_t mac = ESP.getEfuseMac();
  snprintf(deviceId, sizeof(deviceId), "%04X%08X", unsigned((mac>>32)&0xffff), unsigned(mac&0xffffffff));
  storage.begin(deviceId); config.enabledMask = storage.data().calibration.channels();
  hardware::begin(); ble::begin(handleCommand, reportStatus);
  lastTick = millis();
}
void tick() {
  const uint32_t now = millis(); uptimeMs += uint32_t(now-lastTick); lastTick = now;
  ble::service(now);
  MotionConfig motionConfig;
  if (storage.data().motionReferenceValid) {
    motionConfig.referenceValid = true;
    for (size_t axis = 0; axis < 3; ++axis) motionConfig.reference[axis] = storage.data().motionReference[axis];
    motionConfig.toleranceMg = storage.data().motionToleranceMg;
  } else if (MOTION_UPRIGHT_AXIS >= 0 && MOTION_UPRIGHT_AXIS <= 2) {
    motionConfig.referenceValid = true;
    motionConfig.reference[MOTION_UPRIGHT_AXIS] = 1000*MOTION_UPRIGHT_SIGN;
  }
  motion = hardware::motion(now, motionConfig);
  static uint32_t lastSample = 0, lastRaw = 0, lastReport = 0, lastSaveRetry = 0;
  if (uint32_t(now-lastSample) >= config.sampleIntervalMs) { lastSample = now; sample(now); }
  if (rawCapture && measurement.valid && uint32_t(now-lastRaw) >= rawIntervalMs) { lastRaw = now; ble::raw(measurement.raw); }
  if (ble::subscribed() && uint32_t(now-lastReport) >= 2000) {
    lastReport = now; reportVolume(); emitNumber("POSE", unsigned(motion.orientation));
  }
  if (pendingEvent && uint32_t(now-lastSaveRetry) >= 2000) {
    lastSaveRetry = now;
    if (storage.append(unsavedEvent)) { pendingEvent = false; detector.reset(); }
    else ble::emit("ERR EVENT BUFFER");
  }
  synchronizeEvents(now);
  const auto& s = storage.data().settings;
  const uint32_t epoch = epochNow();
  const uint32_t day = epoch ? uint32_t((int64_t(epoch)+s.utcOffsetMinutes*60)/86400) : 0;
  const bool goalReached = epoch && storage.data().progressDay == day && storage.data().confirmedTodayMl >= s.goalMl;
  const bool suppress = calibrating || !estimate.available || verifyRequired || pendingEvent || estimate.volumeMl <= config.minimumChangeMl;
  if (s.automaticLights && reminder.due(now, epoch, s, suppress, goalReached)) lights.request(LightEffect::Reminder, now, 5000);
  hardware::light(s, lights.active(now), now,epoch,hardware::sensorReady() ? touchMask : 0, storage.tiltFeedback(), storage.tiltLight(), storage.touchLight());
}
} // namespace rhea
