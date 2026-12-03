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
float feature(float delta, bool touched, Model model) {
#if RHEA_EXPERIMENTAL_MODELS
  if (model == Model::Binary) return touched ? 32.f : 0.f;
  return delta + (model == Model::Combined && touched ? 16.f : 0.f);
#else
  return delta;
#endif
}
}

void SignalProcessor::reset() { *this = SignalProcessor{}; }
Measurement SignalProcessor::update(const SensorFrame& frame, const ProcessingConfig& config) {
  Measurement result{};
  result.raw = frame;
  result.valid = frame.available && config.enabledMask;
  for (size_t i = 0; i < Channels; ++i) {
    if (!(config.enabledMask & (1U << i))) continue;
    if (frame.filtered[i] > 1023 || frame.baseline[i] > 1020) result.valid = false;
  }
  if (!result.valid) { reset(); return result; }
  bool quiet = initialized_;
  for (size_t i = 0; i < Channels; ++i) {
    const uint16_t bit = 1U << i;
    const float delta = float(frame.baseline[i]) - frame.filtered[i];
    // EMA reduces jitter, while raw step detection prevents smearing disturbances
    // into an apparently stable measurement.
    if ((config.enabledMask & bit) && std::fabs(delta - previous_[i]) > config.noiseLimit) quiet = false;
    previous_[i] = initialized_ ? previous_[i] + .25f*(delta - previous_[i]) : delta;
    result.delta[i] = previous_[i];
    if (bool(frame.touchMask & bit) == bool(mask_ & bit)) streak_[i] = 0;
    else if (++streak_[i] >= config.debounceSamples) {
      mask_ ^= bit; streak_[i] = 0; quiet = false;
    }
  }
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
  const uint16_t activeMask = measurement.debouncedMask & config.enabledMask;
  if (count_ && mask_ != activeMask) { start(volumeMl_); return false; }
  if (count_ >= 20) return true;
  mask_ = activeMask;
  ++count_;
  for (size_t i = 0; i < Channels; ++i) {
    if (!(config.enabledMask & (1U << i))) continue;
    const float value = float(measurement.raw.baseline[i]) - measurement.raw.filtered[i];
    const float d = value - mean_[i];
    mean_[i] += d/count_;
    m2_[i] += d*(value - mean_[i]);
    baseline_[i] += (measurement.raw.baseline[i] - baseline_[i])/count_;
    if ((config.enabledMask & (1U << i)) && count_ > 2 && std::sqrt(m2_[i]/(count_-1)) > config.noiseLimit) {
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
    point.delta[i] = mean_[i]; point.baseline[i] = baseline_[i];
    if (config.enabledMask & (1U << i)) point.noise = std::max(point.noise, std::sqrt(m2_[i]/(count_-1)));
  }
  return point.noise <= config.noiseLimit;
}
bool validateCalibration(const Calibration& calibration, const ProcessingConfig& config) {
  if (calibration.count < 2 || calibration.count > MaxCalibrationPoints ||
      calibration.enabledMask != config.enabledMask || !config.enabledMask) return false;
  if (calibration.points[0].volumeMl != 0 ||
      calibration.points[calibration.count-1].volumeMl != protocol::capacityMl) return false;
  for (size_t p = 0; p < calibration.count; ++p) {
    const auto& point = calibration.points[p];
    if (!std::isfinite(point.noise) || point.noise < 0 || point.noise > config.noiseLimit || point.touchMask > 0xfff) return false;
    if (p && point.volumeMl <= calibration.points[p-1].volumeMl) return false;
    for (size_t i = 0; i < Channels; ++i) {
      if (!std::isfinite(point.delta[i]) || std::fabs(point.delta[i]) > 1023 ||
          !std::isfinite(point.baseline[i]) || point.baseline[i] < 0 || point.baseline[i] > 1020) return false;
    }
    for (size_t q = 0; q < p; ++q) {
      if (rmsDistance(point.delta, calibration.points[q].delta, config.enabledMask) < config.minSeparation) return false;
    }
  }
  return true;
}
Estimate estimateVolume(const Measurement& measurement, const Calibration& calibration,
                        const ProcessingConfig& config, Orientation orientation, Model model) {
  Estimate result{};
#if !RHEA_EXPERIMENTAL_MODELS
  if (model != Model::Analog) { result.quality = Quality::Unknown; return result; }
#endif
  if (!measurement.valid) { result.quality = Quality::SensorError; return result; }
  if (!measurement.stable || (orientation != Orientation::Unknown && orientation != Orientation::Upright)) {
    result.quality = Quality::Unstable; return result;
  }
  if (!validateCalibration(calibration, config)) return result;
  if (model != Model::Analog) {
    // Analog separation alone cannot prove that binary/combined features are
    // distinguishable. Equal touch patterns must not collapse full to 200 ml.
    for (size_t p = 0; p < calibration.count; ++p) for (size_t q = 0; q < p; ++q) {
      float a[Channels]{}, b[Channels]{};
      for (size_t i = 0; i < Channels; ++i) {
        a[i] = feature(calibration.points[p].delta[i], calibration.points[p].touchMask & (1U << i), model);
        b[i] = feature(calibration.points[q].delta[i], calibration.points[q].touchMask & (1U << i), model);
      }
      if (rmsDistance(a, b, config.enabledMask) < config.minSeparation) { result.quality = Quality::Unknown; return result; }
    }
  }
  float best = INFINITY, nextDistance[MaxCalibrationPoints]{}, volumes[MaxCalibrationPoints]{};
  size_t bestSegment = 0;
  bool drift = false;
  for (size_t p = 0; p + 1 < calibration.count; ++p) {
    float numerator = 0, denominator = 0, a[Channels]{}, b[Channels]{}, x[Channels]{};
    const auto& first = calibration.points[p];
    const auto& second = calibration.points[p+1];
    for (size_t i = 0; i < Channels; ++i) if (config.enabledMask & (1U << i)) {
      a[i] = feature(first.delta[i], first.touchMask & (1U << i), model);
      b[i] = feature(second.delta[i], second.touchMask & (1U << i), model);
      x[i] = feature(measurement.delta[i], measurement.debouncedMask & (1U << i), model);
      numerator += (x[i]-a[i])*(b[i]-a[i]); denominator += (b[i]-a[i])*(b[i]-a[i]);
    }
    if (denominator < 1) { nextDistance[p] = INFINITY; continue; }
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
    result.uncertaintyMl = std::max(span/2, span*(best+config.noiseLimit)/std::sqrt(denominator));
    drift = false;
    for (size_t i = 0; i < Channels; ++i) if (config.enabledMask & (1U << i)) {
      const float baseline = first.baseline[i] + t*(second.baseline[i]-first.baseline[i]);
      if (std::fabs(measurement.raw.baseline[i]-baseline) > config.baselineDriftLimit) drift = true;
    }
  }
  if (!std::isfinite(best) || best > config.residualLimit || drift) { result.quality = Quality::Unknown; return result; }
  for (size_t p = 0; p + 1 < calibration.count; ++p) {
    if (p == bestSegment || nextDistance[p] > best+config.noiseLimit) continue;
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
MotionState classifyMotion(int x, int y, int z, const MotionConfig& config, const int* previous) {
  MotionState result{}; result.available = true;
  const int axes[] = {x, y, z};
  const float magnitude = std::sqrt(float(x)*x+float(y)*y+float(z)*z);
  result.intensityMg = std::fabs(magnitude-1000);
  if (previous) {
    const float dx=float(x-previous[0]), dy=float(y-previous[1]), dz=float(z-previous[2]);
    result.intensityMg = std::max(result.intensityMg, std::sqrt(dx*dx+dy*dy+dz*dz));
  }
  if (result.intensityMg > config.movementMg) { result.orientation = Orientation::Moving; return result; }
  if (config.uprightAxis < 0 || config.uprightAxis > 2 || magnitude < 500) return result;
  const float cosAngle = std::max(-1.f, std::min(1.f, config.uprightSign*axes[config.uprightAxis]/magnitude));
  result.tiltDeg = std::acos(cosAngle)*180.f/3.14159265f;
  result.orientation = result.tiltDeg <= config.uprightDeg ? Orientation::Upright :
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
  if (uint32_t(nowMs-since_) < config.settlingMs) return false;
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
