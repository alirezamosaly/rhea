#pragma once
#include "processing.h"
#include "storage.h"

namespace rhea { namespace led {
// Renders one frame into the supplied RGB buffer. The buffer is deliberately
// fixed-size: no heap allocation is needed while BLE and sensors are active.
void render(const UserSettings& settings, LightEffect signal, uint32_t nowMs,
            uint32_t* pixels, size_t count, uint32_t epochSeconds = 0, uint16_t touchFeedbackMask = 0, int tiltXMg = 0, int tiltYMg = 0, Storage::SensorLight tiltLight = {0,180,255,64}, Storage::SensorLight touchLight = {255,255,255,64});
}}
