#pragma once
#include "processing.h"
namespace rhea { namespace ble {
using CommandHandler = void (*)(const char*);
using StatusHandler = void (*)();
bool begin(CommandHandler command, StatusHandler status);
void service(uint32_t nowMs);
void emit(const char* text);
void diagnostic(const char* line);
bool subscribed();
bool connected();
void raw(const SensorFrame& frame);
void acceleration(const char* text);
} }
