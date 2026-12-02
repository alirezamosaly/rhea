#pragma once
// Erst nach Anschluss und Pruefung der Hardware auf 1 setzen.
#ifndef ENABLE_LED_RING
#define ENABLE_LED_RING 0
#endif
#ifndef ENABLE_MMA8451
#define ENABLE_MMA8451 0
#endif

// Beide WS2812-Ringe verwenden denselben Treiber. Alternative: 12.
#define LED_COUNT 24
#define LED_PIN D1
#define LED_INITIAL_BRIGHTNESS 30
#define MMA_ADDRESS 0x1D
#define MMA_INTERVAL_MS 100
#define RAW_CAPTURE_INTERVAL_MS 1000

#define MPR_ADDRESS 0x5A
#define I2C_SDA_PIN D7
#define I2C_SCL_PIN D8
#define LED_BRIGHTNESS_LIMIT 64
// Bump after changing electrodes, wiring or the calibration representation.
#define HARDWARE_REVISION 1
// -1: installation direction not yet known. 0=X, 1=Y, 2=Z.
#define MOTION_UPRIGHT_AXIS -1
#define MOTION_UPRIGHT_SIGN 1
#ifndef RHEA_EXPERIMENTAL_MODELS
#define RHEA_EXPERIMENTAL_MODELS 1
#endif
