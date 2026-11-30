/*********************************************************
This is a library for the MPR121 12-channel Capacitive touch sensor

Designed specifically to work with the MPR121 Breakout in the Adafruit shop
  ----> https://www.adafruit.com/products/

These sensors use I2C communicate, at least 2 pins are required
to interface

Adafruit invests time and resources providing this open source code,
please support Adafruit and open-source hardware by purchasing
products from Adafruit!

Written by Limor Fried/Ladyada for Adafruit Industries.
BSD license, all text above must be included in any redistribution
**********************************************************/
// RHEA: Erweiterung um BLE-Rueckkanal, optionale WS2812 und MMA8451.
#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_MPR121.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>
#include <atomic>
#include <cstring>
#include <cstdio>
#include "freertos/FreeRTOS.h"
#include "freertos/queue.h"
#include "config.h"
#if ENABLE_LED_RING
#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel ring(LED_COUNT, LED_PIN, NEO_GRB + NEO_KHZ800);
#endif
#if ENABLE_MMA8451
#include <Adafruit_MMA8451.h>
#include <Adafruit_Sensor.h>
Adafruit_MMA8451 mma;
#endif

#ifndef _BV
#define _BV(bit) (1 << (bit))
#endif
Adafruit_MPR121 cap;
uint16_t lasttouched = 0;
uint16_t currtouched = 0;
bool mprReady = false;
bool mmaReady = false;

// Bisherige Event-UUID bleibt erhalten.
constexpr char SERVICE_UUID[] = "baea0001-4f67-4f64-9b8d-773e7c341001";
constexpr char EVENT_UUID[]   = "baea0002-4f67-4f64-9b8d-773e7c341001";
constexpr char COMMAND_UUID[] = "baea0003-4f67-4f64-9b8d-773e7c341001";
constexpr char ACCEL_UUID[]   = "baea0004-4f67-4f64-9b8d-773e7c341001";
constexpr char RAW_UUID[]     = "baea0005-4f67-4f64-9b8d-773e7c341001";
BLECharacteristic *events;
BLECharacteristic *acceleration;
BLECharacteristic *rawSamples;
BLE2902 *eventSubscription;
BLE2902 *accelSubscription;
BLE2902 *rawSubscription;
std::atomic<bool> connected{false};
std::atomic<bool> restartAdvertising{false};
std::atomic<bool> commandOverflow{false};
std::atomic<bool> invalidCommand{false};
QueueHandle_t commands;
QueueHandle_t output;
struct Command { char text[40]; };
struct Message { char text[21]; }; // <=20 Bytes: funktioniert auch mit Standard-MTU.
bool outputOverflow = false;
uint8_t red = 0, green = 0, blue = 0;
uint8_t brightness = LED_INITIAL_BRIGHTNESS;
bool ledOn = false;
bool rawCapture = false;
uint32_t rawIntervalMs = RAW_CAPTURE_INTERVAL_MS;
char deviceId[13];

void emit(const char *text) {
  Serial.println(text);
  if (connected.load() && eventSubscription->getNotifications()) {
    Message m{};
    snprintf(m.text, sizeof(m.text), "%s", text);
    if (xQueueSend(output, &m, 0) != pdTRUE) outputOverflow = true;
  }
}

class ServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *) override { connected.store(true); }
  void onDisconnect(BLEServer *) override {
    connected.store(false);
    restartAdvertising.store(true);
  }
};
class CommandCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *characteristic) override {
    auto value = characteristic->getValue();
    if (value.empty() || value.size() >= sizeof(Command{}.text)) {
      invalidCommand.store(true);
      return;
    }
    Command c{};
    for (size_t i = 0; i < value.size(); i++) {
      // Nur druckbares ASCII sowie CR/LF, keine eingebetteten Nullbytes.
      unsigned char ch = value[i];
      if ((ch < 32 && ch != '\r' && ch != '\n') || ch > 126) {
        invalidCommand.store(true);
        return;
      }
    }
    memcpy(c.text, value.data(), value.size());
    if (xQueueSend(commands, &c, 0) != pdTRUE) commandOverflow.store(true);
  }
};

void startBLE() {
  commands = xQueueCreate(16, sizeof(Command));
  output = xQueueCreate(128, sizeof(Message));
  if (!commands || !output) {
    Serial.println("Queue allocation failed");
    while (true) delay(1000);
  }
  BLEDevice::init("RHEA Touch");
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());
  BLEService *service = server->createService(SERVICE_UUID);
  events = service->createCharacteristic(EVENT_UUID,
    BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY);
  eventSubscription = new BLE2902();
  events->addDescriptor(eventSubscription);
  events->setValue("Bereit");
  auto command = service->createCharacteristic(COMMAND_UUID,
    BLECharacteristic::PROPERTY_WRITE);
  command->setCallbacks(new CommandCallbacks());
  acceleration = service->createCharacteristic(ACCEL_UUID,
    BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY);
  accelSubscription = new BLE2902();
  acceleration->addDescriptor(accelSubscription);
  acceleration->setValue("MMA OFF");
  rawSamples = service->createCharacteristic(RAW_UUID,
    BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY);
  rawSubscription = new BLE2902();
  rawSamples->addDescriptor(rawSubscription);
  rawSamples->setValue("R OFF");
  service->start();
  auto advertising = BLEDevice::getAdvertising();
  advertising->addServiceUUID(SERVICE_UUID);
  advertising->setScanResponse(true);
  advertising->start();
}

void reportState() {
  char line[21];
  snprintf(line, sizeof(line), "STATE 0x%03X", unsigned(currtouched));
  emit(line);
}
void reportStatus() {
  emit("RHEA TEST V3");
  char deviceLine[21];
  snprintf(deviceLine, sizeof(deviceLine), "ID %s", deviceId);
  emit(deviceLine);
  emit(mprReady ? "MPR READY" : "MPR ERROR");
#if ENABLE_LED_RING
  emit("LED HARDWARE ON");
#else
  emit("LED DRY RUN");
#endif
#if ENABLE_MMA8451
  emit(mmaReady ? "MMA READY" : "MMA ERROR");
#else
  emit("MMA OFF");
#endif
  char line[21];
  snprintf(line, sizeof(line), "LED COUNT %u", unsigned(LED_COUNT)); emit(line);
  snprintf(line, sizeof(line), "RGB %u %u %u", red, green, blue); emit(line);
  snprintf(line, sizeof(line), "BRIGHT %u", brightness); emit(line);
  emit(ledOn ? "LED STATE ON" : "LED STATE OFF");
  char rawLine[21];
  snprintf(rawLine, sizeof(rawLine), "RAW %s %lu",
           rawCapture ? "ON" : "OFF", (unsigned long)rawIntervalMs);
  emit(rawLine);
  reportState();
}
void applyLED() {
#if ENABLE_LED_RING
  ring.setBrightness(brightness);
  ring.fill(ledOn ? ring.Color(red, green, blue) : 0);
  ring.show();
#endif
}
void handleCommand(Command &c) {
  // CR/LF und aeussere Leerzeichen entfernen.
  size_t n = strlen(c.text);
  while (n && (c.text[n-1] == ' ' || c.text[n-1] == '\r' || c.text[n-1] == '\n'))
    c.text[--n] = 0;
  const char *s = c.text;
  while (*s == ' ') s++;
  int r, g, b, level, used = -1;
  bool ledCommand = false;
  if (!strcmp(s, "PING")) { emit("PONG"); return; }
  if (!strcmp(s, "STATUS")) { reportStatus(); return; }
  if (!strcmp(s, "STATE")) { reportState(); return; }
  if (!strcmp(s, "RAW OFF")) {
    rawCapture = false;
    if (rawSamples) rawSamples->setValue("R OFF");
    emit("OK RAW OFF");
    return;
  }
  if (!strcmp(s, "RAW ON")) {
    if (!mprReady) { emit("ERR MPR NOT READY"); return; }
    rawCapture = true;
    emit("OK RAW ON");
    return;
  }
  if (sscanf(s, "RAW INTERVAL %d%n", &level, &used) == 1 &&
      used >= 0 && s[used] == 0) {
    if (level < 100 || level > 60000) { emit("ERR RAW INTERVAL"); return; }
    rawIntervalMs = (uint32_t)level;
    char response[21];
    snprintf(response, sizeof(response), "OK RAW %d", level);
    emit(response);
    return;
  }
  if (!strcmp(s, "LED OFF")) {
    ledOn = false;
    ledCommand = true;
    applyLED();
    emit("OK LED OFF");
  } else if (sscanf(s, "LED RGB %d %d %d%n", &r, &g, &b, &used) == 3 &&
             used >= 0 && s[used] == 0) {
    if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) {
      emit("ERR RANGE 0..255"); return;
    }
    red = r; green = g; blue = b; ledOn = true;
    ledCommand = true;
    applyLED();
    emit("OK LED RGB");
  } else {
    used = -1;
    if (sscanf(s, "LED BRIGHT %d%n", &level, &used) == 1 &&
        used >= 0 && s[used] == 0) {
      if (level < 0 || level > 255) { emit("ERR RANGE 0..255"); return; }
      brightness = level;
      ledCommand = true;
      applyLED();
      emit("OK LED BRIGHT");
    } else { emit("ERR COMMAND"); return; }
  }
#if !ENABLE_LED_RING
  if (ledCommand) emit("LED DRY RUN");
#endif
}

void serviceBLE() {
  static bool waiting = false;
  static bool wasSubscribed = false;
  static uint32_t disconnectedAt = 0, lastSend = 0;
  if (restartAdvertising.exchange(false)) {
    disconnectedAt = millis(); waiting = true;
    xQueueReset(output);
    xQueueReset(commands);
    wasSubscribed = false;
  }
  if (waiting && millis() - disconnectedAt >= 500) {
    if (!connected.load()) BLEDevice::startAdvertising();
    waiting = false;
  }
  bool subscribed = connected.load() && eventSubscription->getNotifications();
  if (subscribed && !wasSubscribed) reportStatus();
  if (!subscribed && wasSubscribed) xQueueReset(output);
  wasSubscribed = subscribed;
  if (commandOverflow.exchange(false)) emit("ERR COMMAND QUEUE");
  if (invalidCommand.exchange(false)) emit("ERR COMMAND FORMAT");
  Command c{};
  if (xQueueReceive(commands, &c, 0) == pdTRUE) handleCommand(c);
  if (subscribed && millis() - lastSend >= 15) {
    Message m{};
    if (xQueueReceive(output, &m, 0) == pdTRUE) {
      events->setValue(m.text);
      events->notify();
      lastSend = millis();
    } else if (outputOverflow) {
      outputOverflow = false;
      emit("ERR EVENT OVERFLOW");
      reportState();
    }
  }
}

void setup() {
  Serial.begin(115200);
  uint64_t mac = ESP.getEfuseMac();
  snprintf(deviceId, sizeof(deviceId), "%04X%08X",
           (unsigned)((mac >> 32) & 0xffff), (unsigned)(mac & 0xffffffff));
  uint32_t start = millis();
  while (!Serial && millis() - start < 3000) delay(10);
  Serial.println("RHEA TEST V3 - XIAO ESP32-S3");
  Wire.begin(D4, D5);
  mprReady = cap.begin(0x5A, &Wire);
  if (mprReady) {
    Serial.println("MPR121 found! Running auto configuration.");
    cap.setAutoconfig(true); // Wie im funktionierenden Adafruit-Beispiel.
  } else Serial.println("MPR121 not found, check wiring?");
#if ENABLE_LED_RING
  ring.begin();
  applyLED();
#endif
#if ENABLE_MMA8451
  mmaReady = mma.begin(MMA_ADDRESS, &Wire);
  if (mmaReady) mma.setRange(MMA8451_RANGE_2_G);
#endif
  startBLE(); // Auch bei fehlendem Sensor fuer Diagnose erreichbar.
  Serial.println("BLE bereit: RHEA Touch");
}

void loop() {
  // Unveraenderter Vergleich der Touch-Bitmasken aus dem Beispiel.
  if (mprReady) {
    currtouched = cap.touched();
    for (uint8_t i = 0; i < 12; i++) {
      char message[21];
      if ((currtouched & _BV(i)) && !(lasttouched & _BV(i))) {
        snprintf(message, sizeof(message), "%u touched", unsigned(i));
        emit(message);
      }
      if (!(currtouched & _BV(i)) && (lasttouched & _BV(i))) {
        snprintf(message, sizeof(message), "%u released", unsigned(i));
        emit(message);
      }
    }
    lasttouched = currtouched;
  }
  static uint32_t lastRaw = 0;
  if (rawCapture && mprReady && millis() - lastRaw >= rawIntervalMs) {
    lastRaw = millis();
    if (connected.load() && rawSubscription->getNotifications()) {
      for (uint8_t i = 0; i < 12; i++) {
        char packet[21];
        uint16_t filtered = cap.filteredData(i);
        uint16_t baseline = cap.baselineData(i);
        bool touched = currtouched & _BV(i);
        snprintf(packet, sizeof(packet), "R,%u,%u,%u,%u",
                 unsigned(i), unsigned(filtered), unsigned(baseline),
                 touched ? 1U : 0U);
        rawSamples->setValue(packet);
        rawSamples->notify();
        delay(2);
      }
    }
  }
#if ENABLE_MMA8451
  static uint32_t lastAccel = 0;
  if (mmaReady && millis() - lastAccel >= MMA_INTERVAL_MS) {
    lastAccel = millis();
    sensors_event_t event;
    if (mma.getEvent(&event)) {
      // mg = Tausendstel der Erdbeschleunigung; Gravitation enthalten.
      int x = constrain(int(lroundf(event.acceleration.x * 1000 / 9.80665f)), -2000, 2000);
      int y = constrain(int(lroundf(event.acceleration.y * 1000 / 9.80665f)), -2000, 2000);
      int z = constrain(int(lroundf(event.acceleration.z * 1000 / 9.80665f)), -2000, 2000);
      char packet[21];
      snprintf(packet, sizeof(packet), "A,%d,%d,%d", x, y, z);
      Serial.println(packet);
      acceleration->setValue(packet);
      if (connected.load() && accelSubscription->getNotifications()) acceleration->notify();
    }
  }
#endif
  serviceBLE();
  delay(1); // Scheduler freigeben, keine 2-Sekunden-Wartezeit.
}
