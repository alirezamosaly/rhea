#include "storage.h"
#include "config.h"
#include <Preferences.h>
#include <cstring>

namespace rhea {
namespace {
Preferences preferences;
struct LegacySettings {
  uint16_t goalMl = 2000, reminderMinutes = 0;
  uint16_t quietStart = 1320, quietEnd = 480;
  int16_t utcOffsetMinutes = 0;
  uint8_t red = 0, green = 0, blue = 0, brightness = 30;
  bool ledOn = false, automaticLights = true;
};
struct LegacyPersistentData {
  uint32_t version = 1, hardwareRevision = 0, generation = 0;
  char deviceId[13]{}; Calibration calibration{}; LegacySettings settings{};
  BottleEvent events[EventCapacity]{}; uint32_t nextEventId = 1, progressDay = 0, confirmedTodayMl = 0;
  uint8_t eventCount = 0; bool eventGap = false; uint32_t checksum = 0;
};
// Journal candidates are large; keep migration scratch out of loopTask's stack.
PersistentData beginCandidate{};
LegacyPersistentData legacyCandidate{};
uint32_t legacyChecksum(const LegacyPersistentData& data) {
  const auto* bytes=reinterpret_cast<const uint8_t*>(&data); uint32_t hash=2166136261U;
  for (size_t i=0;i<offsetof(LegacyPersistentData,checksum);++i) hash=(hash^bytes[i])*16777619U;
  return hash;
}
void resetCandidate(PersistentData& candidate, const char* id) {
  std::memset(&candidate, 0, sizeof(candidate));
  candidate.version = 1;
  candidate.hardwareRevision = HARDWARE_REVISION;
  std::memcpy(candidate.deviceId, id, sizeof(candidate.deviceId));
  candidate.calibration.enabledMask = uint16_t((1U << Channels)-1);
  candidate.settings = UserSettings{};
  candidate.nextEventId = 1;
}
void resetCalibration(Calibration& calibration) {
  std::memset(&calibration, 0, sizeof(calibration));
  calibration.enabledMask = uint16_t((1U << Channels)-1);
}
void migrateSettings(UserSettings& target, const LegacySettings& source) {
  target.goalMl=source.goalMl; target.reminderMinutes=source.reminderMinutes; target.quietStart=source.quietStart;
  target.quietEnd=source.quietEnd; target.utcOffsetMinutes=source.utcOffsetMinutes; target.red=source.red;
  target.green=source.green; target.blue=source.blue; target.brightness=source.brightness;
  target.ledOn=source.ledOn; target.automaticLights=source.automaticLights;
}
}
bool Storage::begin(const char* id) {
  std::memcpy(data_.deviceId, id, sizeof(data_.deviceId));
  data_.hardwareRevision = HARDWARE_REVISION;
  ready_ = preferences.begin("rhea-v1", false);
  if (!ready_) return false;
  bool loaded = false;
  PersistentData& candidate = beginCandidate;
  resetCandidate(candidate, id);
  for (const char* key : {"slot0", "slot1"}) {
    const size_t size = preferences.getBytesLength(key);
    if (!size) continue;
    if (size != sizeof(candidate)) {
      LegacyPersistentData& legacy = legacyCandidate;
      if (size == sizeof(legacy) && preferences.getBytes(key, &legacy, sizeof(legacy)) == sizeof(legacy) &&
          legacy.version == 1 && legacy.checksum == legacyChecksum(legacy) && !std::memcmp(legacy.deviceId,id,sizeof(legacy.deviceId)) &&
          legacy.eventCount <= EventCapacity) {
        resetCandidate(candidate, id);
        candidate.generation=legacy.generation; std::memcpy(candidate.deviceId,legacy.deviceId,sizeof(candidate.deviceId));
        candidate.calibration=legacy.calibration; migrateSettings(candidate.settings,legacy.settings);
        std::memcpy(candidate.events,legacy.events,sizeof(candidate.events)); candidate.nextEventId=legacy.nextEventId;
        candidate.progressDay=legacy.progressDay; candidate.confirmedTodayMl=legacy.confirmedTodayMl; candidate.eventCount=legacy.eventCount; candidate.eventGap=legacy.eventGap;
        if (legacy.hardwareRevision != HARDWARE_REVISION) resetCalibration(candidate.calibration);
        data_=candidate; loaded=true; continue;
      }
      invalid_=true; continue;
    }
    if (preferences.getBytes(key, &candidate, sizeof(candidate)) != sizeof(candidate) ||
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
      resetCalibration(candidate.calibration);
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
