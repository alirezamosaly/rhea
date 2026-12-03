# RHEA LED Effect Engine

## Hardware baseline

The implementation uses the existing hardware values from `firmware/include/config.h`: 16 WS2812 LEDs on `D10`, `NEO_GRB`, with the existing software brightness limit of 64. No pin, count or electrical limit was changed.

## Effects

| ID | Behaviour | Main parameters |
|---|---|---|
| `SOLID` | One colour on every LED | primary, brightness |
| `RAINBOW` | HSV spectrum rotating around the ring | brightness, speed, direction |
| `COLOR_WAVE` | Smooth wave between two colours | primary, secondary, speed, direction |
| `BREATHING` | Sinusoidal brightness modulation | primary, brightness, speed |
| `COMET` | Moving point with a fading tail | primary, brightness, speed, direction |
| `STATIC_GRADIENT` | Position-based static interpolation | primary, secondary, brightness |
| `AURORA` | Low-cost layered blue/green/turquoise/violet waves | brightness, speed, direction |
| `PROGRESS` | Active LEDs represent 0–100 percent | primary, secondary, progress, brightness |

The firmware calculates frames locally at a maximum of approximately 30 fps. Static frames are not sent repeatedly. BLE is only needed to transfer a new configuration; animation continues after disconnection.

## BLE command

```text
LED FX <ID> <primary-RRGGBB> <secondary-RRGGBB> <brightness 0..255> <speed 1..255> <direction 0|1> <progress 0..100>
```

The final progress value is ignored for all effects except `PROGRESS`. The command limit was extended from 39 to 64 ASCII bytes to accommodate the complete configuration. The acknowledgement is `OK LED FX`. Existing `LED RGB`, `LED BRIGHT`, `LED OFF` and `LED AUTO` commands remain supported; `LED RGB` selects `SOLID`.

## Priorities and limitations

Existing reminder/event/calibration/error priority handling remains in `LightArbiter`. These temporary signals use the same engine with a temporary colour. The actual LED current and sensor interference still require hardware measurements; the software brightness limit is not an electrical current guarantee. Firmware compilation and real ring/BLE/sensor validation remain hardware-dependent when the toolchain or device is unavailable.
