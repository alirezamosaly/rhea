#ifdef RHEA_I2C_DIAGNOSTIC
#include <Arduino.h>
#include <Wire.h>
#include "config.h"

namespace {
bool busReady, mprReady, mmaReady;
uint32_t lastSample;

bool finish(uint8_t addr, uint8_t reg, bool stop) {
  uint8_t error = Wire.endTransmission(stop);
  if (error) Serial.printf("I2C 0x%02X reg 0x%02X: endTransmission=%u\n", addr, reg, error);
  return !error;
}

bool readRegs(uint8_t addr, uint8_t reg, uint8_t *data, uint8_t count) {
  Wire.beginTransmission(addr);
  Wire.write(reg);
  if (!finish(addr, reg, false)) return false;
  size_t got = Wire.requestFrom(addr, count);
  if (got != count) {
    Serial.printf("I2C 0x%02X reg 0x%02X: received %u/%u bytes\n", addr, reg, unsigned(got), count);
    return false;
  }
  for (unsigned i = 0; i < count; ++i) data[i] = Wire.read();
  return true;
}

bool configure(uint8_t addr, uint8_t reg, uint8_t value) {
  Serial.printf("Init 0x%02X: reg 0x%02X <- 0x%02X\n", addr, reg, value);
  Wire.beginTransmission(addr);
  Wire.write(reg);
  Wire.write(value);
  return finish(addr, reg, true);
}

bool expect(uint8_t addr, uint8_t reg, uint8_t expected) {
  uint8_t value;
  if (!readRegs(addr, reg, &value, 1)) return false;
  Serial.printf("Init 0x%02X: reg 0x%02X = 0x%02X (expected 0x%02X)\n", addr, reg, value, expected);
  return value == expected;
}

bool initMpr() {
  if (!configure(MPR_ADDRESS, 0x80, 0x63)) return false; // soft reset
  delay(2);
  return expect(MPR_ADDRESS, 0x5D, 0x24) &&
         configure(MPR_ADDRESS, 0x5C, 0x10) && // charge current 16 uA
         configure(MPR_ADDRESS, 0x5E, 0x8C) && // enable electrodes 0..11
         expect(MPR_ADDRESS, 0x5E, 0x8C);
}

bool initMma() {
  return expect(MMA_ADDRESS, 0x0D, 0x1A) &&
         configure(MMA_ADDRESS, 0x2A, 0) && // standby for range change
         configure(MMA_ADDRESS, 0x0E, 0) && // +/-2 g
         configure(MMA_ADDRESS, 0x2A, 0x21) && // active, 50 Hz, 14-bit
         expect(MMA_ADDRESS, 0x2A, 0x21);
}

bool sampleMpr() {
  uint8_t raw[28], baseline[12];
  if (!readRegs(MPR_ADDRESS, 0, raw, sizeof(raw)) ||
      !readRegs(MPR_ADDRESS, 0x1e, baseline, sizeof(baseline))) return false;
  Serial.printf("MPR touch=%03X OOR=%03X overcurrent=%u\n",
                ((raw[1] & 15) << 8) | raw[0], ((raw[3] & 15) << 8) | raw[2], raw[1] >> 7);
  for (unsigned i = 0; i < 12; ++i) {
    const int filtered = (raw[5+2*i] << 8) | raw[4+2*i];
    const int base = baseline[i] << 2;
    Serial.printf("E%u filtered=%d baseline=%d delta=%d%s\n", i, filtered,
                  base, base-filtered, filtered > 1023 ? " INVALID ADC" : "");
  }
  return true;
}

bool sampleMma() {
  uint8_t raw[6];
  if (!readRegs(MMA_ADDRESS, 0x01, raw, sizeof(raw))) return false;
  Serial.print("MMA8451 [g]:");
  for (unsigned i = 0; i < 3; ++i) {
    int16_t word = int16_t((raw[2*i] << 8) | raw[2*i+1]);
    Serial.printf(" %c=%.4f", "XYZ"[i], word / 16384.0);
  }
  Serial.println();
  return true;
}
}

void setup() {
  Serial.begin(115200);
  busReady = Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN, 100000);
  Serial.printf("I2C SDA=%d SCL=%d 100 kHz: %s\n", I2C_SDA_PIN, I2C_SCL_PIN, busReady ? "OK" : "ERROR");
  if (!busReady) return;
  Wire.setTimeOut(20);
  for (uint8_t addr = 1; addr < 127; ++addr) {
    Wire.beginTransmission(addr);
    uint8_t status = Wire.endTransmission();
    if (!status) Serial.printf("Scan: ACK 0x%02X\n", addr);
    else if (status != 2) Serial.printf("Scan: 0x%02X status=%u\n", addr, status);
  }
  mprReady = initMpr();
  mmaReady = initMma();
  lastSample = millis();
}

void loop() {
  uint32_t now = millis();
  if (uint32_t(now - lastSample) >= 500) {
    lastSample = now;
    if (!busReady) Serial.println("I2C bus unavailable");
    else {
      mprReady = mprReady ? sampleMpr() : initMpr();
      mmaReady = mmaReady ? sampleMma() : initMma();
    }
  }
  delay(1);
}
#endif
