#pragma once
// Erst nach Anschluss und Pruefung der Hardware auf 1 setzen.
#define ENABLE_LED_RING 0
#define ENABLE_MMA8451 0

// Beide WS2812-Ringe verwenden denselben Treiber. Alternative: 12.
#define LED_COUNT 24
#define LED_PIN D1
#define LED_INITIAL_BRIGHTNESS 30
#define MMA_ADDRESS 0x1D
#define MMA_INTERVAL_MS 100
#define RAW_CAPTURE_INTERVAL_MS 1000
