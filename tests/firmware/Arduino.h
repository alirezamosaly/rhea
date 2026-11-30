#pragma once
#include <stdint.h>
#include <string>
namespace fake { inline uint32_t now = 0; }
inline uint32_t millis() { return fake::now; }
struct SerialStub { void begin(unsigned) {} void println(const char*) {} };
struct EspStub {
  uint64_t getEfuseMac() { return 0x123456789abcULL; }
  unsigned getFreeHeap() { return 100000; }
  unsigned getMinFreeHeap() { return 90000; }
};
inline SerialStub Serial;
inline EspStub ESP;
