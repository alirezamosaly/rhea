#pragma once
#include "processing.h"

namespace rhea {
constexpr size_t EventCapacity = 32;
struct PersistentData {
  uint32_t version = 5, hardwareRevision = 0, generation = 0;
  char deviceId[13]{};
  Calibration calibration{};
  ElectrodeCalibration electrodeCalibration{};
  UserSettings settings{};
  int16_t motionReference[3]{};
  bool motionReferenceValid = false;
  uint8_t motionToleranceMg = 25;
  BottleEvent events[EventCapacity]{};
  uint32_t nextEventId = 1;
  uint32_t progressDay = 0, confirmedTodayMl = 0;
  uint8_t eventCount = 0;
  bool eventGap = false;
  uint32_t checksum = 0;
};
uint32_t storageChecksum(const PersistentData& data);
bool validPersistentData(const PersistentData& data, const char* deviceId, uint32_t hardwareRevision);
class Storage {
 public:
  bool begin(const char* deviceId);
  const PersistentData& data() const { return data_; }
  bool calibration(const Calibration& value);
  bool calibration(const Calibration& value, const ElectrodeCalibration& electrodes);
  bool electrodeCalibration(const ElectrodeCalibration& value);
  bool motionAlignment(int16_t x, int16_t y, int16_t z);
  bool settings(const UserSettings& value);
  bool append(BottleEvent& event);
  bool acknowledge(uint32_t id);
  bool progress(uint32_t day, uint32_t totalMl);
  bool tiltFeedback() const { return tiltFeedback_; }
  bool setTiltFeedback(bool enabled);
  struct SensorLight { uint8_t red, green, blue, brightness; };
  SensorLight tiltLight() const { return tiltLight_; }
  SensorLight touchLight() const { return touchLight_; }
  bool setSensorLight(bool tilt, SensorLight light);
  bool ready() const { return ready_; }
  bool recoveredInvalidData() const { return invalid_; }
 private:
  bool commit(PersistentData& candidate);
  bool tiltFeedback_ = true;
  SensorLight tiltLight_{0, 180, 255, 64};
  SensorLight touchLight_{255, 255, 255, 64};
  PersistentData data_{};
  bool ready_ = false, invalid_ = false;
};
} // namespace rhea
