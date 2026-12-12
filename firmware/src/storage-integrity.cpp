#include "storage.h"
#include <cstring>
#include <cstddef>

namespace rhea {
uint32_t storageChecksum(const PersistentData& data) {
  const auto* bytes = reinterpret_cast<const uint8_t*>(&data);
  uint32_t hash = 2166136261U;
  for (size_t i = 0; i < offsetof(PersistentData, checksum); ++i) hash = (hash ^ bytes[i])*16777619U;
  return hash;
}
bool validPersistentData(const PersistentData& d, const char* id, uint32_t hardware) {
  if (d.version != 5 || d.hardwareRevision != hardware ||
      std::memcmp(d.deviceId, id, sizeof(d.deviceId)) ||
      d.checksum != storageChecksum(d) || !validSettings(d.settings) ||
      !d.nextEventId || d.eventCount > EventCapacity) return false;
  if (d.motionToleranceMg < 1 || d.motionToleranceMg > 100) return false;
  if (d.motionReferenceValid) {
    float magnitude = 0;
    for (int16_t axis : d.motionReference) {
      if (axis < -2000 || axis > 2000) return false;
      magnitude += float(axis)*axis;
    }
    if (magnitude < 500.f*500 || magnitude > 1500.f*1500) return false;
  }
  ProcessingConfig config;
  config.enabledMask = d.calibration.enabledMask;
  if (d.calibration.count && !validateCalibration(d.calibration, config)) return false;
  config.enabledMask = d.electrodeCalibration.enabledMask;
  if ((d.electrodeCalibration.dryValid || d.electrodeCalibration.wetValid) &&
      !validateElectrodeCalibration(d.electrodeCalibration, config, false)) return false;
  uint32_t previous = 0;
  for (size_t i = 0; i < d.eventCount; ++i) {
    const auto& e = d.events[i];
    if (!e.id || e.id <= previous || e.id >= d.nextEventId || !e.amountMl ||
        e.amountMl > protocol::capacityMl || uint8_t(e.kind) > uint8_t(EventKind::Refill)) return false;
    previous = e.id;
  }
  return true;
}
}
