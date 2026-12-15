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
struct EffectSettingsV1 {
  uint16_t goalMl = 2000, reminderMinutes = 0;
  uint16_t quietStart = 1320, quietEnd = 480;
  int16_t utcOffsetMinutes = 0;
  uint8_t red = 0, green = 0, blue = 0, brightness = 30;
  bool ledOn = false, automaticLights = true;
  UserSettings::LedPattern ledPattern = UserSettings::LedPattern::Solid;
  uint8_t secondaryRed = 0, secondaryGreen = 100, secondaryBlue = 255;
  uint8_t effectSpeed = 100, effectDirection = 1, cometTail = 5, progress = 0;
};
template<class Settings> struct OldRecord {
  uint32_t version = 1, hardwareRevision = 0, generation = 0;
  char deviceId[13]{}; Calibration calibration{}; Settings settings{};
  BottleEvent events[EventCapacity]{}; uint32_t nextEventId = 1, progressDay = 0, confirmedTodayMl = 0;
  uint8_t eventCount = 0; bool eventGap = false; uint32_t checksum = 0;
};
struct PersistentDataV2 {
  uint32_t version = 2, hardwareRevision = 0, generation = 0;
  char deviceId[13]{};
  Calibration calibration{};
  UserSettings settings{};
  BottleEvent events[EventCapacity]{};
  uint32_t nextEventId = 1, progressDay = 0, confirmedTodayMl = 0;
  uint8_t eventCount = 0;
  bool eventGap = false;
  uint32_t checksum = 0;
};
struct PersistentDataV3 {
  uint32_t version = 3, hardwareRevision = 0, generation = 0;
  char deviceId[13]{};
  Calibration calibration{};
  ElectrodeCalibration electrodeCalibration{};
  UserSettings settings{};
  BottleEvent events[EventCapacity]{};
  uint32_t nextEventId = 1;
  uint32_t progressDay = 0, confirmedTodayMl = 0;
  uint8_t eventCount = 0;
  bool eventGap = false;
  uint32_t checksum = 0;
};
struct PersistentDataV4 {
  uint32_t version = 4, hardwareRevision = 0, generation = 0;
  char deviceId[13]{};
  Calibration calibration{};
  ElectrodeCalibration electrodeCalibration{};
  UserSettings settings{};
  int8_t motionAxis = -1, motionSign = 1;
  BottleEvent events[EventCapacity]{};
  uint32_t nextEventId = 1;
  uint32_t progressDay = 0, confirmedTodayMl = 0;
  uint8_t eventCount = 0;
  bool eventGap = false;
  uint32_t checksum = 0;
};
// Journal candidates are large; keep migration scratch out of loopTask's stack.
PersistentData beginCandidate{};
OldRecord<LegacySettings> legacyCandidate{};
OldRecord<EffectSettingsV1> effectCandidate{};
PersistentDataV2 version2Candidate{};
PersistentDataV3 version3Candidate{};
PersistentDataV4 version4Candidate{};
template<class Record> uint32_t legacyChecksum(const Record& data) {
  const auto* bytes=reinterpret_cast<const uint8_t*>(&data); uint32_t hash=2166136261U;
  for (size_t i=0;i<offsetof(Record,checksum);++i) hash=(hash^bytes[i])*16777619U;
  return hash;
}
void resetCandidate(PersistentData& candidate, const char* id) {
  std::memset(&candidate, 0, sizeof(candidate));
  candidate.version = 5;
  candidate.hardwareRevision = HARDWARE_REVISION;
  std::memcpy(candidate.deviceId, id, sizeof(candidate.deviceId));
  candidate.calibration.enabledMask = uint16_t((1U << Channels)-1);
  candidate.electrodeCalibration.enabledMask = uint16_t((1U << Channels)-1);
  candidate.settings = UserSettings{};
  candidate.motionToleranceMg = 25;
  if (MOTION_UPRIGHT_AXIS >= 0 && MOTION_UPRIGHT_AXIS <= 2) {
    candidate.motionReference[MOTION_UPRIGHT_AXIS] = int16_t(1000*MOTION_UPRIGHT_SIGN);
    candidate.motionReferenceValid = true;
  }
  candidate.nextEventId = 1;
}
void resetCalibration(Calibration& calibration) {
  std::memset(&calibration, 0, sizeof(calibration));
  calibration.enabledMask = uint16_t((1U << Channels)-1);
}
template<class Settings> void copyCommonSettings(UserSettings& target, const Settings& source) {
  target.goalMl=source.goalMl; target.reminderMinutes=source.reminderMinutes; target.quietStart=source.quietStart;
  target.quietEnd=source.quietEnd; target.utcOffsetMinutes=source.utcOffsetMinutes; target.red=source.red;
  target.green=source.green; target.blue=source.blue; target.brightness=source.brightness;
  target.ledOn=source.ledOn; target.automaticLights=source.automaticLights;
}
void migrateSettings(UserSettings& target, const LegacySettings& source) { copyCommonSettings(target,source); }
void migrateSettings(UserSettings& target, const EffectSettingsV1& source) {
  copyCommonSettings(target,source);
  target.ledPattern=source.ledPattern;
  target.secondaryRed=source.secondaryRed; target.secondaryGreen=source.secondaryGreen; target.secondaryBlue=source.secondaryBlue;
  target.effectSpeed=source.effectSpeed; target.effectDirection=source.effectDirection; target.cometTail=source.cometTail; target.progress=source.progress;
}
template<class Record> bool migrate(const char* key, Record& old, PersistentData& candidate, const char* id) {
  if (preferences.getBytesLength(key)!=sizeof(old) || preferences.getBytes(key,&old,sizeof(old))!=sizeof(old) ||
      old.version!=1 || old.checksum!=legacyChecksum(old) || std::memcmp(old.deviceId,id,sizeof(old.deviceId))) return false;
  resetCandidate(candidate,id);
  candidate.hardwareRevision=old.hardwareRevision; candidate.generation=old.generation;
  candidate.calibration=old.calibration; migrateSettings(candidate.settings,old.settings);
  std::memcpy(candidate.events,old.events,sizeof(candidate.events)); candidate.nextEventId=old.nextEventId;
  candidate.progressDay=old.progressDay; candidate.confirmedTodayMl=old.confirmedTodayMl;
  candidate.eventCount=old.eventCount; candidate.eventGap=old.eventGap;
  candidate.checksum=storageChecksum(candidate);
  return validPersistentData(candidate,id,candidate.hardwareRevision);
}
bool migrateVersion2(const char* key, PersistentDataV2& old, PersistentData& candidate, const char* id) {
  if (preferences.getBytesLength(key)!=sizeof(old) ||
      preferences.getBytes(key,&old,sizeof(old))!=sizeof(old) || old.version!=2 ||
      old.checksum!=legacyChecksum(old) || std::memcmp(old.deviceId,id,sizeof(old.deviceId))) return false;
  resetCandidate(candidate,id);
  candidate.hardwareRevision=old.hardwareRevision; candidate.generation=old.generation;
  candidate.calibration=old.calibration; candidate.settings=old.settings;
  std::memcpy(candidate.events,old.events,sizeof(candidate.events)); candidate.nextEventId=old.nextEventId;
  candidate.progressDay=old.progressDay; candidate.confirmedTodayMl=old.confirmedTodayMl;
  candidate.eventCount=old.eventCount; candidate.eventGap=old.eventGap;
  candidate.checksum=storageChecksum(candidate);
  return validPersistentData(candidate,id,candidate.hardwareRevision);
}
bool migrateVersion3(const char* key, PersistentDataV3& old, PersistentData& candidate, const char* id) {
  if (preferences.getBytesLength(key)!=sizeof(old) ||
      preferences.getBytes(key,&old,sizeof(old))!=sizeof(old) || old.version!=3 ||
      old.checksum!=legacyChecksum(old) || std::memcmp(old.deviceId,id,sizeof(old.deviceId))) return false;
  resetCandidate(candidate,id);
  candidate.hardwareRevision=old.hardwareRevision; candidate.generation=old.generation;
  candidate.calibration=old.calibration; candidate.electrodeCalibration=old.electrodeCalibration;
  candidate.settings=old.settings;
  std::memcpy(candidate.events,old.events,sizeof(candidate.events)); candidate.nextEventId=old.nextEventId;
  candidate.progressDay=old.progressDay; candidate.confirmedTodayMl=old.confirmedTodayMl;
  candidate.eventCount=old.eventCount; candidate.eventGap=old.eventGap;
  candidate.checksum=storageChecksum(candidate);
  return validPersistentData(candidate,id,candidate.hardwareRevision);
}
bool migrateVersion4(const char* key, PersistentDataV4& old, PersistentData& candidate, const char* id) {
  if (preferences.getBytesLength(key)!=sizeof(old) ||
      preferences.getBytes(key,&old,sizeof(old))!=sizeof(old) || old.version!=4 ||
      old.checksum!=legacyChecksum(old) || std::memcmp(old.deviceId,id,sizeof(old.deviceId))) return false;
  resetCandidate(candidate,id);
  candidate.hardwareRevision=old.hardwareRevision; candidate.generation=old.generation;
  candidate.calibration=old.calibration; candidate.electrodeCalibration=old.electrodeCalibration;
  candidate.settings=old.settings;
  if (old.motionAxis >= 0 && old.motionAxis <= 2 && (old.motionSign == -1 || old.motionSign == 1)) {
    candidate.motionReference[old.motionAxis] = int16_t(1000*old.motionSign);
    candidate.motionReferenceValid = true;
  }
  std::memcpy(candidate.events,old.events,sizeof(candidate.events)); candidate.nextEventId=old.nextEventId;
  candidate.progressDay=old.progressDay; candidate.confirmedTodayMl=old.confirmedTodayMl;
  candidate.eventCount=old.eventCount; candidate.eventGap=old.eventGap;
  candidate.checksum=storageChecksum(candidate);
  return validPersistentData(candidate,id,candidate.hardwareRevision);
}
}
bool Storage::setTiltFeedback(bool enabled) {
  const uint8_t value = enabled ? 1 : 0;
  if (!ready_ || preferences.putBytes("ledTilt", &value, sizeof(value)) != sizeof(value)) return false;
  tiltFeedback_ = enabled;
  return true;
}
bool Storage::setSensorLight(bool tilt, SensorLight light) {
  if (!ready_ || preferences.putBytes(tilt ? "tiltLight" : "touchLight", &light, sizeof(light)) != sizeof(light)) return false;
  (tilt ? tiltLight_ : touchLight_) = light;
  return true;
}
bool Storage::begin(const char* id) {
  invalid_=false;
  std::memcpy(data_.deviceId, id, sizeof(data_.deviceId));
  data_.hardwareRevision = HARDWARE_REVISION;
  ready_ = preferences.begin("rhea-v1", false);
  if (!ready_) return false;
  uint8_t tilt = 1;
  if (preferences.getBytesLength("ledTilt") == sizeof(tilt)) preferences.getBytes("ledTilt", &tilt, sizeof(tilt));
  tiltFeedback_ = tilt != 0;
  if (preferences.getBytesLength("tiltLight") == sizeof(tiltLight_)) preferences.getBytes("tiltLight", &tiltLight_, sizeof(tiltLight_));
  if (preferences.getBytesLength("touchLight") == sizeof(touchLight_)) preferences.getBytes("touchLight", &touchLight_, sizeof(touchLight_));
  bool loaded = false;
  PersistentData& candidate = beginCandidate;
  resetCandidate(candidate, id);
  for (const char* key : {"slot0", "slot1"}) {
    const size_t size = preferences.getBytesLength(key);
    if (!size) continue;
    if (size != sizeof(candidate)) {
      if (!migrateVersion2(key,version2Candidate,candidate,id) &&
          !migrateVersion3(key,version3Candidate,candidate,id) &&
          !migrateVersion4(key,version4Candidate,candidate,id) &&
          !migrate(key,effectCandidate,candidate,id) && !migrate(key,legacyCandidate,candidate,id)) {
        invalid_=true; continue;
      }
    } else if (preferences.getBytes(key, &candidate, sizeof(candidate)) != sizeof(candidate) ||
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
      candidate.electrodeCalibration = ElectrodeCalibration{};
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
bool Storage::calibration(const Calibration& value, const ElectrodeCalibration& electrodes) {
  PersistentData candidate = data_;
  candidate.calibration = value;
  candidate.electrodeCalibration = electrodes;
  return commit(candidate);
}
bool Storage::electrodeCalibration(const ElectrodeCalibration& value) {
  PersistentData candidate = data_; candidate.electrodeCalibration = value; return commit(candidate);
}
bool Storage::motionAlignment(int16_t x, int16_t y, int16_t z) {
  const int16_t reference[] = {x, y, z};
  float magnitude = 0;
  for (int16_t axis : reference) {
    if (axis < -2000 || axis > 2000) return false;
    magnitude += float(axis)*axis;
  }
  if (magnitude < 500.f*500 || magnitude > 1500.f*1500) return false;
  PersistentData candidate = data_;
  std::memcpy(candidate.motionReference, reference, sizeof(reference));
  candidate.motionReferenceValid = true;
  candidate.motionToleranceMg = 25;
  return commit(candidate);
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
