// Preserve the working Adafruit initialization, on-chip filters and hysteresis.
#include "hardware.h"
#include "config.h"
#include "transport.h"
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
uint32_t lastRetry = 0;
#if ENABLE_LED_RING
Adafruit_NeoPixel ring(LED_COUNT, LED_PIN, NEO_GRB+NEO_KHZ800);
#endif
#if ENABLE_MMA8451
Adafruit_MMA8451 mma;
#endif
bool readRegisters(uint8_t address, uint8_t* bytes, uint8_t count) {
  Wire.beginTransmission(MPR_ADDRESS); Wire.write(address);
  if (Wire.endTransmission(false)) return false;
  if (Wire.requestFrom(uint8_t(MPR_ADDRESS), count) != count) {
    while (Wire.available()) Wire.read(); return false;
  }
  for (uint8_t i = 0; i < count; ++i) bytes[i] = Wire.read();
  return true;
}
bool initializeMpr() {
  const bool ready = capacitive.begin(MPR_ADDRESS, &Wire);
  if (ready) capacitive.setAutoconfig(true);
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
bool sensorReady() { return mprReady; }
bool motionReady() { return mmaReady; }
SensorFrame sample(uint32_t now) {
  SensorFrame result{}; result.timestampMs = now;
  if (!mprReady) {
    if (uint32_t(now-lastRetry) >= 2000) { lastRetry = now; mprReady = initializeMpr(); }
    return result;
  }
  uint8_t touch[2], filtered[24], baseline[12], ecr;
  mprReady = readRegisters(0x5e, &ecr, 1) && (ecr&15) == Channels &&
    readRegisters(0, touch, 2) && readRegisters(4, filtered, 24) && readRegisters(0x1e, baseline, 12);
  if (!mprReady) return result;
  result.available = true;
  result.touchMask = (uint16_t(touch[1]) << 8 | touch[0]) & 0xfff;
  for (size_t i = 0; i < Channels; ++i) {
    result.filtered[i] = uint16_t(filtered[2*i+1]) << 8 | filtered[2*i];
    result.baseline[i] = uint16_t(baseline[i]) << 2;
  }
  return result;
}
MotionState motion(uint32_t now) {
  MotionState result{};
#if ENABLE_MMA8451
  static uint32_t last = 0;
  static MotionState current{};
  static int previous[3]{};
  static bool havePrevious = false;
  if (!mmaReady || uint32_t(now-last) < MMA_INTERVAL_MS) return current;
  last = now;
  Wire.beginTransmission(MMA_ADDRESS);
  if (Wire.endTransmission()) { mmaReady = false; current = MotionState{}; return current; }
  sensors_event_t event;
  if (!mma.getEvent(&event)) { mmaReady = false; current = MotionState{}; return current; }
  int axes[] = {int(lroundf(event.acceleration.x*1000/9.80665f)),
                int(lroundf(event.acceleration.y*1000/9.80665f)),
                int(lroundf(event.acceleration.z*1000/9.80665f))};
  MotionConfig config; config.uprightAxis = MOTION_UPRIGHT_AXIS; config.uprightSign = MOTION_UPRIGHT_SIGN;
  current = classifyMotion(axes[0], axes[1], axes[2], config, havePrevious ? previous : nullptr);
  for (unsigned i = 0; i < 3; ++i) previous[i] = axes[i]; havePrevious = true;
  char packet[21];
  snprintf(packet, sizeof(packet), "A,%d,%d,%d", constrain(axes[0], -2000, 2000),
           constrain(axes[1], -2000, 2000), constrain(axes[2], -2000, 2000));
  ble::acceleration(packet);
  return current;
#endif
  return result;
}
void light(const UserSettings& settings, LightEffect effect, uint32_t now) {
#if ENABLE_LED_RING
  static uint32_t lastColor = UINT32_MAX;
  static uint8_t lastBrightness = 0;
  uint8_t red = settings.red, green = settings.green, blue = settings.blue;
  bool on = settings.ledOn;
  if (effect != LightEffect::None && settings.automaticLights) {
    on = (now/500)%2 == 0;
    switch (effect) {
      case LightEffect::Error: red=255; green=0; blue=0; break;
      case LightEffect::Calibration: red=100; green=0; blue=255; break;
      case LightEffect::Event: red=0; green=180; blue=80; break;
      default: red=0; green=100; blue=255; break;
    }
  }
  const uint32_t color = on ? ring.Color(red, green, blue) : 0;
  const uint8_t brightness = std::min(settings.brightness, uint8_t(LED_BRIGHTNESS_LIMIT));
  if (color == lastColor && brightness == lastBrightness) return;
  ring.setBrightness(brightness); ring.fill(color); ring.show();
  lastColor = color; lastBrightness = brightness;
#endif
}
} }
