// BLEDevice/Bluedroid and all existing UUIDs are deliberately retained.
#include "transport.h"
#include "protocol.h"
#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>
#include <atomic>
#include <cstring>
#include <cstdio>
#include "freertos/FreeRTOS.h"
#include "freertos/queue.h"

namespace rhea { namespace ble {
namespace {
struct Command { char text[protocol::maxCommandBytes+1]; };
struct Message { char text[protocol::maxMessageBytes+1]; };
QueueHandle_t commands = nullptr, output = nullptr;
BLECharacteristic *events = nullptr, *accel = nullptr, *rawSamples = nullptr;
BLE2902 *eventSubscription = nullptr, *accelSubscription = nullptr, *rawSubscription = nullptr;
std::atomic<bool> isConnected{false}, restartAdvertising{false}, commandOverflow{false}, invalidCommand{false};
bool outputOverflow = false, available = false;
CommandHandler onCommand = nullptr;
StatusHandler onStatus = nullptr;
SensorFrame rawFrame{};
uint8_t rawChannel = Channels+1;
bool rawDiagnosticPhase = false;
class ServerCallbacks : public BLEServerCallbacks {
  uint8_t previous[6]{};
  bool seen = false;
  uint8_t previousType = 255;
  void onConnect(BLEServer*, esp_ble_gatts_cb_param_t* p) override {
    const auto& c = p->connect;
    const auto* a = c.remote_bda;
    const bool match = seen && previousType == c.ble_addr_type && !memcmp(previous, a, 6);
    Serial.printf("BLE local=RHEA Touch peerName=UNKNOWN mac=%02X:%02X:%02X:%02X:%02X:%02X addrType=%u connection=%s handle=%u\n",
      a[0], a[1], a[2], a[3], a[4], a[5], unsigned(c.ble_addr_type),
      match ? "RECONNECT" : !seen ? "FIRST_THIS_BOOT" : "UNKNOWN", c.conn_id);
    memcpy(previous, a, 6); previousType = c.ble_addr_type; seen = true;
    isConnected.store(true);
  }
  void onDisconnect(BLEServer*, esp_ble_gatts_cb_param_t* p) override {
    Serial.printf("BLE disconnect handle=%u reason=0x%02X\n", p->disconnect.conn_id, unsigned(p->disconnect.reason));
    isConnected.store(false); restartAdvertising.store(true);
  }
};
class CommandCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic* characteristic) override {
    const auto value = characteristic->getValue();
    if (value.empty() || value.size() > protocol::maxCommandBytes) { invalidCommand.store(true); return; }
    for (unsigned char ch : value) {
      if ((ch < 32 && ch != '\r' && ch != '\n') || ch > 126) { invalidCommand.store(true); return; }
    }
    Command c{}; std::memcpy(c.text, value.data(), value.size());
    // Only trailing line endings are allowed; embedded command delimiters fail.
    size_t n = value.size();
    while (n && (c.text[n-1] == ' ' || c.text[n-1] == '\r' || c.text[n-1] == '\n')) c.text[--n] = 0;
    if (std::strchr(c.text, '\r') || std::strchr(c.text, '\n')) { invalidCommand.store(true); return; }
    if (xQueueSend(commands, &c, 0) != pdTRUE) commandOverflow.store(true);
  }
};
BLECharacteristic* notification(BLEService* service, const char* uuid, BLE2902*& subscription) {
  auto* result = service->createCharacteristic(uuid, BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY);
  subscription = new BLE2902(); result->addDescriptor(subscription); return result;
}
}
bool connected() { return isConnected.load(); }
bool subscribed() { return available && connected() && eventSubscription->getNotifications(); }
bool begin(CommandHandler command, StatusHandler status) {
  commands = xQueueCreate(16, sizeof(Command)); output = xQueueCreate(64, sizeof(Message));
  if (!commands || !output) {
    if (commands) vQueueDelete(commands);
    if (output) vQueueDelete(output);
    commands = output = nullptr;
    Serial.println("ERR BLE QUEUES"); return false;
  }
  onCommand = command; onStatus = status;
  BLEDevice::init("RHEA Touch");
  auto* server = BLEDevice::createServer(); server->setCallbacks(new ServerCallbacks());
  // Explicit handle budget for 5 characteristics and their CCCDs.
  auto* service = server->createService(BLEUUID(protocol::serviceUuid), 24);
  events = notification(service, protocol::eventUuid, eventSubscription); events->setValue("Bereit");
  auto* control = service->createCharacteristic(protocol::commandUuid, BLECharacteristic::PROPERTY_WRITE);
  control->setCallbacks(new CommandCallbacks());
  accel = notification(service, protocol::accelerationUuid, accelSubscription); accel->setValue("MMA OFF");
  rawSamples = notification(service, protocol::rawUuid, rawSubscription); rawSamples->setValue("R OFF");
  service->start();
  auto* advertising = BLEDevice::getAdvertising(); advertising->addServiceUUID(protocol::serviceUuid);
  advertising->setScanResponse(true); advertising->start(); available = true; return true;
}
void emit(const char* text) {
  Serial.println(text);
  if (!subscribed()) return;
  if (std::strlen(text) > protocol::maxMessageBytes) { outputOverflow = true; return; }
  Message message{}; std::strcpy(message.text, text);
  if (xQueueSend(output, &message, 0) != pdTRUE) outputOverflow = true;
}
void raw(const SensorFrame& frame) {
  // Keep a coherent snapshot; never mix channels from different sample cycles.
  if (!available || !connected() || !rawSubscription->getNotifications() || rawChannel <= Channels) return;
  rawFrame = frame; rawChannel = 0; rawDiagnosticPhase = false;
}
void acceleration(const char* text) {
  if (!available) return;
  accel->setValue(text);
  if (connected() && accelSubscription->getNotifications()) accel->notify();
}
void service(uint32_t now) {
  if (!available) return;
  static bool waiting = false, wasSubscribed = false;
  static uint32_t disconnectedAt = 0, lastSend = 0;
  if (restartAdvertising.exchange(false)) {
    disconnectedAt = now; waiting = true; wasSubscribed = false; rawChannel = Channels+1;
    xQueueReset(output); xQueueReset(commands); outputOverflow = false;
  }
  if (waiting && uint32_t(now-disconnectedAt) >= 500) {
    if (!connected()) BLEDevice::startAdvertising(); waiting = false;
  }
  const bool active = subscribed();
  if (!active && wasSubscribed) { xQueueReset(output); rawChannel = Channels+1; }
  wasSubscribed = active;
  if (commandOverflow.exchange(false)) emit("ERR COMMAND QUEUE");
  if (invalidCommand.exchange(false)) emit("ERR COMMAND FORMAT");
  Command c{};
  if (xQueueReceive(commands, &c, 0) == pdTRUE) {
    const char* start = c.text; while (*start == ' ') ++start; onCommand(start);
  }
  if (!connected() || uint32_t(now-lastSend) < 15) return;
  if (active && outputOverflow) {
    outputOverflow = false; xQueueReset(output);
    emit("ERR EVENT OVERFLOW"); onStatus(); lastSend = now; return;
  }
  Message message{};
  if (active && xQueueReceive(output, &message, 0) == pdTRUE) {
    events->setValue(message.text); events->notify(); lastSend = now; return;
  }
  if (rawChannel <= Channels && rawSubscription->getNotifications()) {
    char packet[21];
    if (!rawChannel) {
      std::snprintf(packet, sizeof(packet), "F,%08lX", (unsigned long)rawFrame.timestampMs);
      rawChannel = 1;
    } else if (!rawDiagnosticPhase) {
      const uint8_t channel = rawChannel-1;
      const int difference = int(rawFrame.baseline[channel])-int(rawFrame.filtered[channel]);
      std::snprintf(packet, sizeof(packet), "D,%u,%d,%u", channel, difference,
                    rawFrame.fluctuation[channel]);
      rawDiagnosticPhase = true;
    } else {
      const uint8_t channel = rawChannel-1;
      std::snprintf(packet, sizeof(packet), "R,%u,%u,%u,%u", channel,
        rawFrame.filtered[channel], rawFrame.baseline[channel], (rawFrame.touchMask >> channel)&1U);
      rawDiagnosticPhase = false; ++rawChannel;
    }
    rawSamples->setValue(packet); rawSamples->notify(); lastSend = now;
  }
}
} }
