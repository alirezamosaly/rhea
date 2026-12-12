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
  if (d.version != 4 || d.hardwareRevision != hardware ||
      std::memcmp(d.deviceId, id, sizeof(d.deviceId)) ||
      d.checksum != storageChecksum(d) || !validSettings(d.settings) ||
      d.motionAxis < -1 || d.motionAxis > 2 ||
      (d.motionSign != -1 && d.motionSign != 1) ||
      !d.nextEventId || d.eventCount > EventCapacity) return false;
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
