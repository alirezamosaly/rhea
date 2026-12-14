#include "processing.h"
#include "config.h"
#include <cmath>
#include <algorithm>

namespace rhea {
namespace {
float rmsDistance(const float* a, const float* b, uint16_t mask) {
  float sum = 0;
  unsigned count = 0;
  for (size_t i = 0; i < Channels; ++i) if (mask & (1U << i)) {
    const float d = a[i] - b[i]; sum += d*d; ++count;
  }
  return count ? std::sqrt(sum / count) : INFINITY;
}
}

void SignalProcessor::reset() { *this = SignalProcessor{}; }
Measurement SignalProcessor::update(const SensorFrame& frame, const ProcessingConfig& config) {
  Measurement result{};
  result.raw = frame;
  result.valid = frame.available && config.enabledMask && !(frame.invalidMask & config.enabledMask);
  for (size_t i = 0; i < Channels; ++i) {
    if (!(config.enabledMask & (1U << i))) continue;
    if (frame.filtered[i] > 1023 || frame.baseline[i] > 1020) result.valid = false;
  }
  if (!result.valid) { reset(); return result; }
  const uint8_t medianWindow = config.medianWindow >= 1 && config.medianWindow <= 9 &&
    config.medianWindow % 2 ? config.medianWindow : 5;
  const uint8_t averageWindow = config.averageWindow >= 1 && config.averageWindow <= 10 ?
    config.averageWindow : 10;
  for (size_t i = 0; i < Channels; ++i) rawHistory_[i][historyIndex_] = frame.filtered[i];
  if (historyCount_ < 10) ++historyCount_;
  const bool windowsReady = historyCount_ >= medianWindow && historyCount_ >= averageWindow;
  bool quiet = initialized_ && windowsReady && filterReady_;
  if (!windowsReady) stableSince_ = frame.timestampMs;
  else if (!filterReady_) { filterReady_ = true; stableSince_ = frame.timestampMs; quiet = false; }
  for (size_t i = 0; i < Channels; ++i) {
    const uint16_t bit = 1U << i;
    uint16_t values[9]{};
    const uint8_t medianCount = std::min(historyCount_, medianWindow);
    for (uint8_t n = 0; n < medianCount; ++n) {
      const uint8_t index = uint8_t((historyIndex_ + 10 - 1 - n) % 10);
      values[n] = rawHistory_[i][index];
    }
    std::sort(values, values + medianCount);
    const uint16_t median = values[medianCount/2];
    medianHistory_[i][historyIndex_] = median;

    const uint8_t averageCount = std::min(historyCount_, averageWindow);
    uint32_t sum = 0;
    for (uint8_t n = 0; n < averageCount; ++n) {
      const uint8_t index = uint8_t((historyIndex_ + 10 - n) % 10);
      sum += medianHistory_[i][index];
    }
    const uint16_t filtered = uint16_t((sum + averageCount/2) / averageCount);
    uint16_t minimum = UINT16_MAX, maximum = 0;
    for (uint8_t n = 0; n < averageCount; ++n) {
      const uint8_t index = uint8_t((historyIndex_ + 10 - 1 - n) % 10);
      minimum = std::min(minimum, rawHistory_[i][index]);
      maximum = std::max(maximum, rawHistory_[i][index]);
    }
    result.raw.filtered[i] = filtered;
    result.raw.fluctuation[i] = uint16_t(maximum - minimum);
    result.filtered[i] = float(filtered);
    if (!(config.enabledMask & bit)) continue;
    if (initialized_ && (std::fabs(result.filtered[i] - previous_[i]) > config.noiseLimit ||
        result.raw.fluctuation[i] > config.fluctuationLimit)) quiet = false;
    previous_[i] = result.filtered[i];

    const bool touched = frame.touchMask & bit;
    const bool debounced = mask_ & bit;
    if (touched == debounced) {
      touchPendingMask_ &= uint16_t(~bit);
      continue;
    }
    if (!(touchPendingMask_ & bit) || bool(touchCandidateMask_ & bit) != touched) {
      touchPendingMask_ |= bit;
      if (touched) touchCandidateMask_ |= bit; else touchCandidateMask_ &= uint16_t(~bit);
      touchSince_[i] = frame.timestampMs;
    } else if (uint32_t(frame.timestampMs - touchSince_[i]) >= config.debounceMs) {
      if (touched) mask_ |= bit; else mask_ &= uint16_t(~bit);
      touchPendingMask_ &= uint16_t(~bit);
      quiet = false;
    }
  }
  historyIndex_ = uint8_t((historyIndex_ + 1) % 10);
  if (!quiet) stableSince_ = frame.timestampMs;
  initialized_ = true;
  result.debouncedMask = mask_;
  // Diagnostics only: the touched=water hypothesis is not hardware-validated.
  // Check vertical neighbors only when their actual positions are configured.
  for (size_t lower = 0; lower < Channels; ++lower) {
    const auto& a = config.positions[lower];
    if (!(config.enabledMask & (1U << lower)) || a.heightMm < 0 || a.angleDeg < 0) continue;
    for (size_t upper = 0; upper < Channels; ++upper) {
      const auto& b = config.positions[upper];
      if (!(config.enabledMask & (1U << upper)) || b.heightMm <= a.heightMm || b.angleDeg < 0) continue;
      if (std::fabs(a.angleDeg-b.angleDeg) < .1f && (mask_ & (1U << upper)) && !(mask_ & (1U << lower))) result.layoutWarning = true;
    }
  }
  result.stable = quiet && uint32_t(frame.timestampMs - stableSince_) >= config.settlingMs;
  return result;
}

void CalibrationCapture::start(uint16_t volumeMl) {
  *this = CalibrationCapture{}; volumeMl_ = volumeMl;
}
bool CalibrationCapture::add(const Measurement& measurement, const ProcessingConfig& config) {
  if (!measurement.valid || !measurement.stable) return false;
  if (count_ >= 20) return true;
  mask_ = measurement.debouncedMask & config.enabledMask;
  ++count_;
  for (size_t i = 0; i < Channels; ++i) {
    if (!(config.enabledMask & (1U << i))) continue;
    const float value = measurement.raw.filtered[i];
    const float d = value - mean_[i];
    mean_[i] += d/count_;
    m2_[i] += d*(value - mean_[i]);
    baseline_[i] += (measurement.raw.baseline[i] - baseline_[i])/count_;
    if (count_ > 2 && std::sqrt(m2_[i]/(count_-1)) > config.noiseLimit) {
      start(volumeMl_); return false;
    }
  }
  return count_ >= 20;
}
bool CalibrationCapture::finish(CalibrationPoint& point, const ProcessingConfig& config) const {
  if (count_ < 20) return false;
  point = CalibrationPoint{};
  point.volumeMl = volumeMl_; point.touchMask = mask_;
  for (size_t i = 0; i < Channels; ++i) {
    point.filtered[i] = mean_[i]; point.baseline[i] = baseline_[i];
    if (config.enabledMask & (1U << i)) point.noise = std::max(point.noise, std::sqrt(m2_[i]/(count_-1)));
  }
  return point.noise <= config.noiseLimit;
}
bool validateCalibration(const Calibration& calibration, const ProcessingConfig& config) {
  if (calibration.count < (calibration.freeMode() ? 1 : 2) || calibration.count > MaxCalibrationPoints ||
      calibration.channels() != config.enabledMask || !config.enabledMask || (calibration.enabledMask & 0x7000)) return false;
  if (!calibration.freeMode() && (calibration.points[0].volumeMl != 0 ||
      calibration.points[calibration.count-1].volumeMl != protocol::capacityMl)) return false;
  for (size_t p = 0; p < calibration.count; ++p) {
    const auto& point = calibration.points[p];
    if (point.volumeMl > protocol::capacityMl) return false;
    if (!std::isfinite(point.noise) || point.noise < 0 || point.noise > config.noiseLimit || point.touchMask > 0xfff) return false;
    if (p && point.volumeMl <= calibration.points[p-1].volumeMl) return false;
    for (size_t i = 0; i < Channels; ++i) {
      if (!std::isfinite(point.filtered[i]) || std::fabs(point.filtered[i]) > 1023 ||
          !std::isfinite(point.baseline[i]) || point.baseline[i] < 0 || point.baseline[i] > 1020) return false;
    }
    for (size_t q = 0; !calibration.freeMode() && q < p; ++q) {
      if (rmsDistance(point.filtered, calibration.points[q].filtered, config.enabledMask) < config.minSeparation) return false;
    }
  }
  return true;
}
bool validateElectrodeCalibration(const ElectrodeCalibration& calibration,
                                  const ProcessingConfig& config, bool requireBoth) {
  if (calibration.enabledMask != config.enabledMask || !config.enabledMask ||
      (requireBoth && (!calibration.dryValid || !calibration.wetValid))) return false;
  for (size_t i = 0; i < Channels; ++i) if (config.enabledMask & (1U << i)) {
    if (calibration.dryValid && (!std::isfinite(calibration.dryFiltered[i]) ||
        calibration.dryFiltered[i] < 0 || calibration.dryFiltered[i] > 1023 ||
        !std::isfinite(calibration.noise[i]) || calibration.noise[i] < 0 ||
        calibration.noise[i] > config.noiseLimit)) return false;
    if (calibration.wetValid && (!std::isfinite(calibration.wetFiltered[i]) ||
        calibration.wetFiltered[i] < 0 || calibration.wetFiltered[i] > 1023 ||
        !std::isfinite(calibration.noise[i]) || calibration.noise[i] < 0 ||
        calibration.noise[i] > config.noiseLimit)) return false;
    if (requireBoth && std::fabs(calibration.wetFiltered[i]-calibration.dryFiltered[i]) <
        config.minSeparation) return false;
  }
  return true;
}
Estimate estimateVolume(const Measurement& measurement, const Calibration& calibration,
                        const ElectrodeCalibration& electrodes, const ProcessingConfig& config,
                        Orientation orientation, Model model) {
  Estimate result{};
  if (model != Model::Analog) { result.quality = Quality::Unknown; return result; }
  if (!measurement.valid) { result.quality = Quality::SensorError; return result; }
  if (!measurement.stable || (orientation != Orientation::Unknown && orientation != Orientation::Upright)) {
    result.quality = Quality::Unstable; return result;
  }
  if (!validateCalibration(calibration, config)) return result;
  if (calibration.freeMode()) {
    result.quality = Quality::Unknown;
    float low = INFINITY, high = -INFINITY;
    bool ambiguous = false;
    for (size_t p = 1; p < calibration.count; ++p) {
      const auto& a = calibration.points[p-1];
      const auto& b = calibration.points[p];
      const float tolerance = std::max(config.minSeparation/2, 3 * std::max(a.noise, b.noise));
      float left = 0, right = 1;
      bool distinguishable = false;
      for (size_t i = 0; i < Channels; ++i) if (config.enabledMask & (1U << i)) {
        const float span = b.filtered[i] - a.filtered[i];
        const float offset = measurement.filtered[i] - a.filtered[i];
        if (std::fabs(span) < 0.001f) {
          if (std::fabs(offset) > tolerance) { left = 2; break; }
          continue;
        }
        distinguishable |= std::fabs(span) > 2*tolerance;
        const float t = offset/span, radius = tolerance/std::fabs(span);
        left = std::max(left,t-radius); right = std::min(right,t+radius);
      }
      if (left > right) continue;
      if (!distinguishable) { ambiguous = true; left = 0; right = 1; }
      const float ml = float(b.volumeMl-a.volumeMl);
      const float start = a.volumeMl+left*ml, end = a.volumeMl+right*ml;
      if (start > high + 0.01f && std::isfinite(high)) ambiguous = true;
      low = std::min(low,start); high = std::max(high,end);
    }
    if (!std::isfinite(low)) return result;
    result.volumeMl = (low+high)/2; result.uncertaintyMl = (high-low)/2;
    if (ambiguous || high-low >= config.minimumChangeMl) { result.rangeOnly = true; return result; }
    result.available = true; result.quality = Quality::Estimated; return result;
  }
  if (!validateElectrodeCalibration(electrodes, config)) return result;
  float best = INFINITY, nextDistance[MaxCalibrationPoints]{}, volumes[MaxCalibrationPoints]{};
  size_t bestSegment = 0;
  unsigned enabledChannels = 0;
  for (size_t i = 0; i < Channels; ++i) if (config.enabledMask & (1U << i)) ++enabledChannels;
  const float minimumDenominator = config.minFeatureSeparation*config.minFeatureSeparation*enabledChannels;
  for (size_t p = 0; p + 1 < calibration.count; ++p) {
    float numerator = 0, denominator = 0, a[Channels]{}, b[Channels]{}, x[Channels]{};
    const auto& first = calibration.points[p];
    const auto& second = calibration.points[p+1];
    for (size_t i = 0; i < Channels; ++i) if (config.enabledMask & (1U << i)) {
      const float span = electrodes.wetFiltered[i]-electrodes.dryFiltered[i];
      a[i] = (first.filtered[i]-electrodes.dryFiltered[i])/span;
      b[i] = (second.filtered[i]-electrodes.dryFiltered[i])/span;
      x[i] = (measurement.filtered[i]-electrodes.dryFiltered[i])/span;
      numerator += (x[i]-a[i])*(b[i]-a[i]); denominator += (b[i]-a[i])*(b[i]-a[i]);
    }
    if (denominator < minimumDenominator) { nextDistance[p] = INFINITY; continue; }
    const float t = std::max(0.f, std::min(1.f, numerator/denominator));
    float predicted[Channels]{};
    for (size_t i = 0; i < Channels; ++i) predicted[i] = a[i] + t*(b[i]-a[i]);
    nextDistance[p] = rmsDistance(predicted, x, config.enabledMask);
    volumes[p] = first.volumeMl + t*(second.volumeMl-first.volumeMl);
    if (nextDistance[p] >= best) continue;
    best = nextDistance[p]; bestSegment = p;
    result.volumeMl = volumes[p];
    // A conservative model-resolution estimate, not a measured confidence interval.
    const float span = float(second.volumeMl-first.volumeMl);
    result.uncertaintyMl = std::max(span/2, span*(best+config.featureNoiseLimit)/std::sqrt(denominator));
  }
  if (!std::isfinite(best) || best > config.residualLimit) { result.quality = Quality::Unknown; return result; }
  for (size_t p = 0; p + 1 < calibration.count; ++p) {
    if (p == bestSegment || nextDistance[p] > best+config.featureNoiseLimit) continue;
    if (std::fabs(volumes[p]-result.volumeMl) > result.uncertaintyMl) {
      result.quality = Quality::Unknown; return result;
    }
  }
  if (result.uncertaintyMl > protocol::capacityMl) { result.quality = Quality::Unknown; return result; }
  result.available = true; result.quality = Quality::Estimated;
  return result;
}
const char* qualityName(Quality q) {
  switch (q) {
    case Quality::Estimated: return "ESTIMATED";
    case Quality::Unstable: return "UNSTABLE";
    case Quality::Unknown: return "UNKNOWN";
    case Quality::SensorError: return "SENSOR_ERROR";
    default: return "CAL_REQUIRED";
  }
}
int motionDeltaOutsideTolerance(int value, int reference, int toleranceMg) {
  const int delta = value-reference;
  if (std::abs(delta) <= toleranceMg) return 0;
  return delta-(delta > 0 ? toleranceMg : -toleranceMg);
}
void MotionFilter::update(const int input[3], int output[3]) {
  for (size_t axis = 0; axis < 3; ++axis) history_[axis][index_] = input[axis];
  if (count_ < 5) ++count_;
  for (size_t axis = 0; axis < 3; ++axis) {
    int values[5]{};
    for (uint8_t sample = 0; sample < count_; ++sample) values[sample] = history_[axis][sample];
    std::sort(values, values+count_);
    output[axis] = values[count_/2];
  }
  index_ = uint8_t((index_+1)%5);
}
MotionState classifyMotion(int x, int y, int z, const MotionConfig& config, const int* previous) {
  MotionState result{}; result.available = true;
  const int axes[] = {x, y, z};
  int adjusted[3]{};
  float magnitudeSquared = 0, referenceMagnitudeSquared = 0, dot = 0;
  for (size_t axis = 0; axis < 3; ++axis) {
    const int reference = config.referenceValid ? config.reference[axis] : 0;
    const int delta = config.referenceValid
      ? motionDeltaOutsideTolerance(axes[axis], reference, config.toleranceMg) : axes[axis];
    adjusted[axis] = reference+delta;
    magnitudeSquared += float(adjusted[axis])*adjusted[axis];
    referenceMagnitudeSquared += float(reference)*reference;
    dot += float(adjusted[axis])*reference;
  }
  const float magnitude = std::sqrt(magnitudeSquared);
  const float referenceMagnitude = config.referenceValid ? std::sqrt(referenceMagnitudeSquared) : 1000.f;
  result.intensityMg = std::fabs(magnitude-referenceMagnitude);
  if (previous) {
    const float dx=float(x-previous[0]), dy=float(y-previous[1]), dz=float(z-previous[2]);
    result.intensityMg = std::max(result.intensityMg, std::sqrt(dx*dx+dy*dy+dz*dz));
  }
  if (result.intensityMg > config.movementMg) { result.orientation = Orientation::Moving; return result; }
  if (!config.referenceValid || magnitude < 500 || referenceMagnitude < 500) return result;
  const float cosAngle = std::max(-1.f, std::min(1.f, dot/(magnitude*referenceMagnitude)));
  result.tiltDeg = std::acos(cosAngle)*180.f/3.14159265f;
  const bool outsideTolerance = adjusted[0] != config.reference[0] ||
    adjusted[1] != config.reference[1] || adjusted[2] != config.reference[2];
  result.orientation = !outsideTolerance ? Orientation::Upright :
    result.tiltDeg >= config.invertedDeg ? Orientation::Inverted :
    result.tiltDeg >= config.horizontalDeg ? Orientation::Horizontal : Orientation::Tilted;
  return result;
}
bool EventDetector::update(const Estimate& estimate, uint32_t nowMs,
                           const ProcessingConfig& config, BottleEvent& event) {
  if (!estimate.available || estimate.quality != Quality::Estimated) {
    candidateActive_ = false;
    // A sensor failure / changed baseline invalidates continuity. Motion alone
    // keeps the last stable reference so a later removal can be detected.
    if (estimate.quality == Quality::SensorError || estimate.quality == Quality::Unknown ||
        estimate.quality == Quality::CalibrationRequired) initialized_ = false;
    return false;
  }
  if (!initialized_) {
    referenceMl_ = estimate.volumeMl; referenceUncertaintyMl_ = estimate.uncertaintyMl;
    initialized_ = true; return false;
  }
  const float change = estimate.volumeMl-referenceMl_;
  const float threshold = std::max(float(config.minimumChangeMl), referenceUncertaintyMl_+estimate.uncertaintyMl);
  if (std::fabs(change) <= threshold) { candidateActive_ = false; return false; }
  if (!candidateActive_ || std::fabs(estimate.volumeMl-candidateMl_) > config.minimumChangeMl/2.f) {
    candidateMl_ = estimate.volumeMl; since_ = nowMs; candidateActive_ = true; return false;
  }
  if (uint32_t(nowMs-since_) < config.debounceMs) return false;
  event = BottleEvent{};
  event.amountMl = uint16_t(std::lround(std::fabs(change)));
  event.kind = change > 0 ? EventKind::Refill : EventKind::Removal;
  referenceMl_ = estimate.volumeMl; referenceUncertaintyMl_ = estimate.uncertaintyMl;
  candidateActive_ = false; return true;
}
bool validSettings(const UserSettings& s) {
  return s.goalMl >= 250 && s.goalMl <= 6000 && s.reminderMinutes <= 1440 &&
    s.quietStart < 1440 && s.quietEnd < 1440 && s.utcOffsetMinutes >= -840 && s.utcOffsetMinutes <= 840 &&
    uint8_t(s.ledPattern) <= uint8_t(UserSettings::LedPattern::Progress) && s.effectSpeed > 0 &&
    s.effectDirection <= 1 && s.progress <= 100 && s.reminderLight.pattern <= 7 &&
    s.reminderLight.speed > 0 && s.reminderLight.direction <= 1 && s.reminderLight.progress <= 100;
}
bool inQuietHours(uint16_t minute, uint16_t start, uint16_t end) {
  if (start == end) return false;
  return start < end ? minute >= start && minute < end : minute >= start || minute < end;
}
bool Reminder::due(uint32_t nowMs, uint32_t epoch, const UserSettings& settings, bool suppressed, bool goalReached) {
  if (!settings.reminderMinutes || suppressed || goalReached) return false;
  // Quiet hours cannot safely be honored without a clock: fail closed.
  if (!epoch && settings.quietStart != settings.quietEnd) return false;
  const int64_t localMinutes = int64_t(epoch/60)+settings.utcOffsetMinutes;
  const uint16_t minute = uint16_t((localMinutes%1440+1440)%1440);
  if (epoch && inQuietHours(minute, settings.quietStart, settings.quietEnd)) return false;
  if (uint32_t(nowMs-last_) < uint32_t(settings.reminderMinutes)*60000) return false;
  last_ = nowMs; return true;
}
void LightArbiter::request(LightEffect effect, uint32_t now, uint32_t duration) {
  if (priorities_[static_cast<unsigned>(effect)] < priorities_[static_cast<unsigned>(active(now))]) return;
  effect_ = effect; started_ = now; duration_ = duration;
}
LightEffect LightArbiter::active(uint32_t now) {
  if (effect_ != LightEffect::None && uint32_t(now-started_) >= duration_) effect_ = LightEffect::None;
  return effect_;
}
} // namespace rhea
