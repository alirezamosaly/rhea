#pragma once
#include <stdint.h>
#include <stddef.h>
#include "protocol.h"

namespace rhea {
constexpr size_t Channels = protocol::touchChannelCount;
constexpr size_t MaxCalibrationPoints = 12;
struct ElectrodePosition {
  // Negative values mean unknown. They must be measured on the actual bottle.
  float heightMm = -1, angleDeg = -1, sensingSpanMm = -1;
};
// Experimental software defaults, not measured physical accuracy.
struct ProcessingConfig {
  uint32_t sampleIntervalMs = 50;
  uint32_t settlingMs = 400;
  uint32_t motionSettlingMs = 1500;
  uint32_t debounceMs = 400;
  uint8_t medianWindow = 5;
  uint8_t averageWindow = 10;
  float noiseLimit = 4;
  float fluctuationLimit = 12;
  float minSeparation = 6;
  float minFeatureSeparation = 0.05f;
  float residualLimit = 0.20f;
  float featureNoiseLimit = 0.05f;
  uint16_t minimumChangeMl = 30;
  uint16_t enabledMask = 0xfff;
  ElectrodePosition positions[Channels]{};
};
enum class Quality : uint8_t { Estimated, Unstable, Unknown, SensorError, CalibrationRequired };
enum class Model : uint8_t { Analog, Binary, Combined };
enum class Orientation : uint8_t { Unknown, Upright, Tilted, Horizontal, Inverted, Moving };
struct SensorFrame {
  uint32_t timestampMs = 0;
  uint16_t filtered[Channels]{};
  uint16_t baseline[Channels]{};
  uint16_t fluctuation[Channels]{};
  uint16_t invalidMask = 0;
  uint16_t touchMask = 0;
  bool available = false;
};
struct Measurement {
  SensorFrame raw{};
  float filtered[Channels]{};
  uint16_t debouncedMask = 0;
  bool stable = false;
  bool valid = false;
  bool layoutWarning = false;
};
struct CalibrationPoint {
  uint16_t volumeMl = 0;
  uint16_t touchMask = 0;
  float filtered[Channels]{};
  float baseline[Channels]{};
  float noise = 0;
};
struct Calibration {
  // Bit 15 distinguishes empirical curves without changing the flash record layout.
  static constexpr uint16_t FreeMode = 0x8000;
  uint16_t enabledMask = 0xfff;
  uint16_t channels() const { return enabledMask & 0xfff; }
  bool freeMode() const { return enabledMask & FreeMode; }
  uint8_t count = 0;
  CalibrationPoint points[MaxCalibrationPoints]{};
};
struct ElectrodeCalibration {
  uint16_t enabledMask = 0xfff;
  bool dryValid = false, wetValid = false;
  float dryFiltered[Channels]{}, wetFiltered[Channels]{}, noise[Channels]{};
};
struct Estimate {
  Quality quality = Quality::CalibrationRequired;
  float volumeMl = 0;
  float uncertaintyMl = 0;
  bool available = false;
  bool rangeOnly = false;
};
class SignalProcessor {
 public:
  Measurement update(const SensorFrame& frame, const ProcessingConfig& config);
  void reset();
 private:
  uint16_t rawHistory_[Channels][10]{}, medianHistory_[Channels][10]{};
  float previous_[Channels]{};
  uint32_t touchSince_[Channels]{};
  uint16_t mask_ = 0, touchCandidateMask_ = 0, touchPendingMask_ = 0;
  uint8_t historyCount_ = 0, historyIndex_ = 0;
  uint32_t stableSince_ = 0;
  bool initialized_ = false, filterReady_ = false;
};
class CalibrationCapture {
 public:
  void start(uint16_t volumeMl);
  bool add(const Measurement& measurement, const ProcessingConfig& config);
  bool finish(CalibrationPoint& point, const ProcessingConfig& config) const;
  uint8_t count() const { return count_; }
 private:
  uint16_t volumeMl_ = 0, mask_ = 0;
  uint8_t count_ = 0;
  float mean_[Channels]{}, m2_[Channels]{}, baseline_[Channels]{};
};
bool validateCalibration(const Calibration& calibration, const ProcessingConfig& config);
bool validateElectrodeCalibration(const ElectrodeCalibration& calibration,
                                  const ProcessingConfig& config, bool requireBoth = true);
Estimate estimateVolume(const Measurement& measurement, const Calibration& calibration,
                        const ElectrodeCalibration& electrodes, const ProcessingConfig& config, Orientation orientation,
                        Model model = Model::Analog);
const char* qualityName(Quality quality);

struct MotionConfig {
  int reference[3]{};
  bool referenceValid = false;
  int toleranceMg = 25;
  float horizontalDeg = 70, invertedDeg = 140;
  float movementMg = 150;
};
struct MotionState {
  Orientation orientation = Orientation::Unknown;
  float tiltDeg = 0, intensityMg = 0;
  bool available = false;
};
MotionState classifyMotion(int x, int y, int z, const MotionConfig& config,
                           const int* previous = nullptr);
int motionDeltaOutsideTolerance(int value, int reference, int toleranceMg = 25);
class MotionFilter {
 public:
  void update(const int input[3], int output[3]);
  void reset() { *this = MotionFilter{}; }
 private:
  int history_[3][5]{};
  uint8_t count_ = 0, index_ = 0;
};

enum class EventKind : uint8_t { Removal, Refill };
struct BottleEvent {
  uint32_t id = 0;
  uint32_t epochSeconds = 0; // 0 means no trustworthy wall clock.
  uint16_t amountMl = 0;
  EventKind kind = EventKind::Removal;
};
class EventDetector {
 public:
  bool update(const Estimate& estimate, uint32_t nowMs,
              const ProcessingConfig& config, BottleEvent& event);
  void reset() { initialized_ = false; candidateActive_ = false; }
 private:
  bool initialized_ = false, candidateActive_ = false;
  float referenceMl_ = 0, referenceUncertaintyMl_ = 0, candidateMl_ = 0;
  uint32_t since_ = 0;
};

struct LedProfile {
  uint8_t pattern = 3;
  uint8_t red = 0, green = 180, blue = 255, brightness = 30;
  uint8_t secondaryRed = 0, secondaryGreen = 100, secondaryBlue = 255;
  uint8_t speed = 100, direction = 1, progress = 0;
};
struct UserSettings {
  uint16_t goalMl = 2000, reminderMinutes = 0;
  uint16_t quietStart = 1320, quietEnd = 480;
  int16_t utcOffsetMinutes = 0;
  uint8_t red = 0, green = 0, blue = 0, brightness = 30;
  bool ledOn = false;
  bool automaticLights = true;
  enum class LedPattern : uint8_t { Solid, Rainbow, ColorWave, Breathing, Comet, StaticGradient, Aurora, Progress };
  LedPattern ledPattern = LedPattern::Solid;
  uint8_t secondaryRed = 0, secondaryGreen = 100, secondaryBlue = 255;
  uint8_t effectSpeed = 100, effectDirection = 1, cometTail = 5, progress = 0;
  LedProfile reminderLight{};
  bool touchFeedback = false;
};
bool validSettings(const UserSettings& settings);
bool inQuietHours(uint16_t minute, uint16_t start, uint16_t end);
class Reminder {
 public:
  bool due(uint32_t nowMs, uint32_t epochSeconds, const UserSettings& settings,
           bool suppressed, bool goalReached);
  void drank(uint32_t nowMs) { last_ = nowMs; }
 private:
  uint32_t last_ = 0;
};
enum class LightEffect : uint8_t { None, Reminder, Event, Calibration, Error };
class LightArbiter {
 public:
  void priority(LightEffect effect, uint8_t priority) { priorities_[static_cast<unsigned>(effect)] = priority; }
  void request(LightEffect effect, uint32_t nowMs, uint32_t durationMs);
  void cancel(LightEffect effect) { if (effect_ == effect) effect_ = LightEffect::None; }
  LightEffect active(uint32_t nowMs);
 private:
  LightEffect effect_ = LightEffect::None;
  uint32_t started_ = 0, duration_ = 0;
  uint8_t priorities_[5] = {0, 1, 2, 3, 4};
};
} // namespace rhea
