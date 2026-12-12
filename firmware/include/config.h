#pragma once
#include <stdint.h>
#ifndef ENABLE_LED_RING
#define ENABLE_LED_RING 1
#endif
#ifndef ENABLE_MMA8451
#define ENABLE_MMA8451 1
#endif

// CUQ WS2812 ring: 16 LEDs, data input connected to XIAO D10.
#define LED_COUNT 16
#define LED_PIN D0
#define LED_INITIAL_BRIGHTNESS 30
#define MMA_ADDRESS 0x1D
#define MMA_INTERVAL_MS 100
#define RAW_CAPTURE_INTERVAL_MS 1000

#define MPR_ADDRESS 0x5A
#define I2C_SDA_PIN D7
#define I2C_SCL_PIN D8
#define LED_BRIGHTNESS_LIMIT 255
// Bump after changing electrodes, wiring or the calibration representation.
constexpr unsigned MprCdc = 16; // microamps
constexpr unsigned MprCdt = 1;  // code 1 = 0.5 us; each increment doubles time
constexpr unsigned MprFfi = 2;  // 6, 10, 18, 34 samples
constexpr unsigned MprSfi = 2;  // 4, 6, 10, 18 samples
constexpr unsigned MprEsi = 3;  // interval = 2^code ms
static_assert(MprCdc >= 1 && MprCdc <= 63 && MprCdt >= 1 && MprCdt <= 7 &&
              MprFfi < 4 && MprSfi < 4 && MprEsi < 8, "Invalid MPR121 configuration");
constexpr uint32_t HARDWARE_REVISION = (3UL << 16) | (MprCdc << 10) | (MprCdt << 7) |
                                       (MprFfi << 5) | (MprSfi << 3) | MprEsi;
// -1: installation direction not yet known. 0=X, 1=Y, 2=Z.
#define MOTION_UPRIGHT_AXIS -1
#define MOTION_UPRIGHT_SIGN 1
