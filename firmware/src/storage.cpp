#include "storage.h"
#include "config.h"
#include <Preferences.h>
#include <cstring>

namespace rhea {
namespace { Preferences preferences; }
bool Storage::begin(const char* id) {
  std::memcpy(data_.deviceId, id, sizeof(data_.deviceId));
  data_.hardwareRevision = HARDWARE_REVISION;
  ready_ = preferences.begin("rhea-v1", false);
  if (!ready_) return false;
  bool loaded = false;
  PersistentData candidate{};
  for (const char* key : {"slot0", "slot1"}) {
    const size_t size = preferences.getBytesLength(key);
    if (!size) continue;
    if (size != sizeof(candidate) || preferences.getBytes(key, &candidate, sizeof(candidate)) != sizeof(candidate) ||
        !validPersistentData(candidate, id, candidate.hardwareRevision)) { invalid_ = true; continue; }
    if (!loaded || int32_t(candidate.generation-data_.generation) > 0) { data_ = candidate; loaded = true; }
  }
  if (loaded) {
    // Keep the last valid calibration readable, but don't issue potentially
    // reused IDs if a newer journal record may have been lost.
    if (invalid_) ready_ = false;
    if (ready_ && data_.hardwareRevision != HARDWARE_REVISION) {
      // A deliberate hardware/layout change invalidates calibration, not
      // already issued event IDs, pending history or user settings.
      candidate = data_; candidate.hardwareRevision = HARDWARE_REVISION;
      candidate.calibration = Calibration{};
      if (!commit(candidate)) ready_ = false;
    }
    return ready_;
  }
  // An invalid existing journal must never silently reset event IDs and create
  // collisions with records already stored by the app.
  if (invalid_) { ready_ = false; return false; }
  candidate = data_;
  if (!commit(candidate)) ready_ = false;
  return ready_;
}
bool Storage::commit(PersistentData& candidate) {
  if (!ready_) return false;
  candidate.generation = data_.generation+1;
  candidate.checksum = storageChecksum(candidate);
  const char* key = candidate.generation & 1 ? "slot1" : "slot0";
  if (preferences.putBytes(key, &candidate, sizeof(candidate)) != sizeof(candidate)) return false;
  data_ = candidate;
  return true;
}
bool Storage::calibration(const Calibration& value) {
  PersistentData candidate = data_; candidate.calibration = value; return commit(candidate);
}
bool Storage::settings(const UserSettings& value) {
  if (!validSettings(value)) return false;
  PersistentData candidate = data_; candidate.settings = value; return commit(candidate);
}
bool Storage::append(BottleEvent& event) {
  if (data_.eventCount == EventCapacity || data_.nextEventId == UINT32_MAX) {
    if (!data_.eventGap) { PersistentData candidate = data_; candidate.eventGap = true; commit(candidate); }
    return false;
  }
  PersistentData candidate = data_;
  event.id = candidate.nextEventId++;
  candidate.events[candidate.eventCount++] = event;
  return commit(candidate);
}
bool Storage::acknowledge(uint32_t id) {
  size_t index = 0;
  while (index < data_.eventCount && data_.events[index].id != id) ++index;
  // Idempotent ACK; future/unissued IDs are rejected.
  if (index == data_.eventCount) return id && id < data_.nextEventId;
  PersistentData candidate = data_;
  for (size_t i = index+1; i < candidate.eventCount; ++i) candidate.events[i-1] = candidate.events[i];
  --candidate.eventCount;
  return commit(candidate);
}
bool Storage::progress(uint32_t day, uint32_t totalMl) {
  if (data_.progressDay == day && data_.confirmedTodayMl == totalMl) return true;
  PersistentData candidate = data_; candidate.progressDay = day; candidate.confirmedTodayMl = totalMl;
  return commit(candidate);
}
}
