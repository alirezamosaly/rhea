// Preserve the working Adafruit initialization, on-chip filters and hysteresis.
#include "hardware.h"
#include "config.h"
#include "transport.h"
#include "led_effects.h"
#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_MPR121.h>
#if ENABLE_LED_RING
#include <Adafruit_NeoPixel.h>
#endif
#if ENABLE_MMA8451
#include <Adafruit_MMA8451.h>
#include <Adafruit_Sensor.h>
#endif
#include <cmath>
#include <algorithm>

namespace rhea { namespace hardware {
namespace {
Adafruit_MPR121 capacitive;
bool mprReady = false, mmaReady = false;
int tiltXMg = 0, tiltYMg = 0;
MotionFilter motionFilter;
uint32_t lastRetry = 0;
uint8_t readFailures = 0, touchThreshold = 12, releaseThreshold = 6;
#if ENABLE_LED_RING
Adafruit_NeoPixel ring(LED_COUNT, LED_PIN, NEO_GRB+NEO_KHZ800);
#endif
#if ENABLE_MMA8451
Adafruit_MMA8451 mma;
#endif
bool readRegisters(uint8_t address, uint8_t* bytes, uint8_t count) {
  for (uint8_t attempt = 0; attempt < 2; ++attempt) {
    Wire.beginTransmission(MPR_ADDRESS); Wire.write(address);
    if (Wire.endTransmission(false)) continue;
    if (Wire.requestFrom(uint8_t(MPR_ADDRESS), count) != count) {
      while (Wire.available()) Wire.read();
      continue;
    }
    for (uint8_t i = 0; i < count; ++i) bytes[i] = Wire.read();
    return true;
  }
  return false;
}
bool initializeMpr() {
  const bool ready = capacitive.begin(MPR_ADDRESS, &Wire);
  if (ready) {
    uint8_t active;
    if (!readRegisters(MPR121_ECR, &active, 1) || (active & 15) != Channels) return false;
    capacitive.writeRegister(MPR121_ECR, 0);
    auto configure = [](uint8_t reg, uint8_t mask, uint8_t bits) {
      uint8_t value, actual;
      if (!readRegisters(reg, &value, 1)) return false;
      value = (value & ~mask) | bits;
      capacitive.writeRegister(reg, value);
      return readRegisters(reg, &actual, 1) && actual == value;
    };
    uint8_t state;
    bool configured = readRegisters(MPR121_ECR, &state, 1) && state == 0 &&
      configure(MPR121_AUTOCONFIG0, 0x03, 0) && // disable both ACE and ARE
      configure(MPR121_CONFIG1, 0xff, (MprFfi << 6) | MprCdc) &&
      configure(MPR121_CONFIG2, 0xff, (MprCdt << 5) | (MprSfi << 3) | MprEsi);
    capacitive.writeRegister(MPR121_ECR, active);
    if (!configured || !readRegisters(MPR121_ECR, &state, 1) || state != active) return false;
    capacitive.setThresholds(touchThreshold, releaseThreshold);
    readFailures = 0;
  }
  return ready;
}
}
void begin() {
  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN); Wire.setTimeOut(20);
  mprReady = initializeMpr();
#if ENABLE_MMA8451
  mmaReady = mma.begin(MMA_ADDRESS, &Wire);
  if (mmaReady) mma.setRange(MMA8451_RANGE_2_G);
#endif
#if ENABLE_LED_RING
  ring.begin(); ring.clear(); ring.show();
#endif
}
bool sensorReady() { return mprReady && !readFailures; }
bool motionReady() { return mmaReady; }
bool setTouchThresholds(uint8_t touch, uint8_t release) {
  if (!touch || release > touch) return false;
  touchThreshold = touch;
  releaseThreshold = release;
  if (mprReady) capacitive.setThresholds(touchThreshold, releaseThreshold);
  return true;
}
void touchThresholds(uint8_t& touch, uint8_t& release) {
  touch = touchThreshold;
  release = releaseThreshold;
}
SensorFrame sample(uint32_t now) {
  SensorFrame result{}; result.timestampMs = now;
  if (!mprReady) {
    if (uint32_t(now-lastRetry) >= 1000) { lastRetry = now; mprReady = initializeMpr(); }
    return result;
  }
  uint8_t touch[4], baseline[12], ecr;
  bool readOk = readRegisters(MPR121_ECR, &ecr, 1) && (ecr&15) == Channels &&
    readRegisters(0, touch, 4) && readRegisters(0x1e, baseline, 12);
  for (size_t i = 0; readOk && i < Channels; ++i) {
    result.filtered[i] = capacitive.filteredData(i);
    // BusIO returns -1 on failure (0xffff after conversion), outside ADC range.
    readOk = result.filtered[i] <= 1023;
  }
  if (!readOk) {
    if (++readFailures >= 3) { mprReady = false; lastRetry = now; }
    return result;
  }
  readFailures = 0;
  result.outOfRange = uint16_t(touch[3]) << 8 | touch[2];
  result.available = !(result.outOfRange || (touch[1] & 0x80));
  result.touchMask = (uint16_t(touch[1]) << 8 | touch[0]) & 0xfff;
  for (size_t i = 0; i < Channels; ++i) {
    // Baseline is only telemetry; never substitute it for an endpoint.
    result.baseline[i] = uint16_t(baseline[i]) << 2;
  }
  return result;
}
MotionState motion(uint32_t now, const MotionConfig& config) {
  MotionState result{};
#if ENABLE_MMA8451
  static uint32_t last = 0;
  static MotionState current{};
  static int previous[3]{};
  static bool havePrevious = false;
  if (!mmaReady || uint32_t(now-last) < MMA_INTERVAL_MS) return current;
  last = now;
  Wire.beginTransmission(MMA_ADDRESS);
  if (Wire.endTransmission()) {
    mmaReady = false; current = MotionState{}; motionFilter.reset(); havePrevious = false;
    tiltXMg = tiltYMg = 0; return current;
  }
  sensors_event_t event;
  if (!mma.getEvent(&event)) {
    mmaReady = false; current = MotionState{}; motionFilter.reset(); havePrevious = false;
    tiltXMg = tiltYMg = 0; return current;
  }
  int axes[] = {int(lroundf(event.acceleration.x*1000/9.80665f)),
                int(lroundf(event.acceleration.y*1000/9.80665f)),
                int(lroundf(event.acceleration.z*1000/9.80665f))};
  int filtered[3]{};
  motionFilter.update(axes, filtered);
  current = classifyMotion(filtered[0], filtered[1], filtered[2], config, havePrevious ? previous : nullptr);
  for (unsigned i = 0; i < 3; ++i) previous[i] = filtered[i];
  havePrevious = true;
  if (config.referenceValid) {
    tiltXMg = motionDeltaOutsideTolerance(filtered[0], config.reference[0], config.toleranceMg);
    tiltYMg = motionDeltaOutsideTolerance(filtered[1], config.reference[1], config.toleranceMg);
  } else tiltXMg = tiltYMg = 0;
  char packet[21];
  snprintf(packet, sizeof(packet), "A,%d,%d,%d", constrain(axes[0], -2000, 2000),
           constrain(axes[1], -2000, 2000), constrain(axes[2], -2000, 2000));
  ble::acceleration(packet);
  return current;
#endif
  (void)config;
  return result;
}
void light(const UserSettings& settings, LightEffect effect, uint32_t now, uint32_t epoch, uint16_t touchFeedbackMask, bool tiltEnabled) {
#if ENABLE_LED_RING
  static uint32_t pixels[LED_COUNT]{}; static uint32_t lastFrame=UINT32_MAX;
  const bool dynamic = settings.ledPattern != UserSettings::LedPattern::Solid || effect != LightEffect::None;
  if (dynamic && uint32_t(now-lastFrame) < 33) return;
  led::render(settings,effect,now,pixels,LED_COUNT,epoch,touchFeedbackMask, tiltEnabled && mmaReady ? tiltXMg : 0, tiltEnabled && mmaReady ? tiltYMg : 0);
  bool changed=dynamic || lastFrame==UINT32_MAX;
  for (size_t i=0;i<LED_COUNT;++i) { if (ring.getPixelColor(i)!=pixels[i]) changed=true; ring.setPixelColor(i,pixels[i]); }
  if (changed) ring.show(); lastFrame=now;
#endif
}
} }
