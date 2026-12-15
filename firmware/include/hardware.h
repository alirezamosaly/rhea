#pragma once
#include "processing.h"
#include "storage.h"
namespace rhea { namespace hardware {
void begin();
SensorFrame sample(uint32_t nowMs);
bool sensorReady();
bool motionReady();
bool setTouchThresholds(uint8_t touch, uint8_t release);
void touchThresholds(uint8_t& touch, uint8_t& release);
MotionState motion(uint32_t nowMs, const MotionConfig& config);
void light(const UserSettings& settings, LightEffect effect, uint32_t nowMs, uint32_t epochSeconds, uint16_t touchFeedbackMask, bool tiltEnabled, Storage::SensorLight tiltLight, Storage::SensorLight touchLight);
} }
