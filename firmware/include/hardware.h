#pragma once
#include "processing.h"
namespace rhea { namespace hardware {
void begin();
SensorFrame sample(uint32_t nowMs);
bool sensorReady();
bool motionReady();
MotionState motion(uint32_t nowMs);
void light(const UserSettings& settings, LightEffect effect, uint32_t nowMs, uint32_t epochSeconds, uint16_t touchFeedbackMask);
} }
