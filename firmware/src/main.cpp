#include <Arduino.h>
#include "runtime.h"

void setup() { rhea::begin(); }
void loop() {
  rhea::tick();
  delay(1); // Let the RTOS schedule BLE; product timing is non-blocking.
}
