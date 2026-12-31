#include "runtime.h"
#include "hardware.h"
#include "transport.h"
#include "storage.h"
#include "Arduino.h"
#include "Preferences.h"
#include "led_effects.h"
#include <iostream>
#include <vector>
#include <string>
#include <algorithm>
#include <stdexcept>

namespace fake {
rhea::ble::CommandHandler command = nullptr;
std::vector<std::string> messages;
unsigned volume = 0;
uint16_t touchMask = 0;
uint32_t pixels[16]{};
bool sensor = true, connected = true, motionSensor = false;
}
namespace rhea { namespace hardware {
void begin() {}
bool sensorReady() { return fake::sensor; }
bool motionReady() { return fake::motionSensor; }
bool setTouchThresholds(uint8_t, uint8_t) { return true; }
void touchThresholds(uint8_t& touch, uint8_t& release) { touch=12; release=6; }
MotionState motion(uint32_t, const MotionConfig&) { return MotionState{}; }
SensorFrame sample(uint32_t now) {
  SensorFrame f{}; f.available=fake::sensor; f.timestampMs=now; f.touchMask=fake::touchMask;
  for (size_t i=0;i<Channels;++i) { f.baseline[i]=800; f.filtered[i]=uint16_t(800-fake::volume/10); }
  return f;
}
void light(const UserSettings& s, LightEffect effect, uint32_t now, uint32_t epoch, uint16_t touch, bool, Storage::SensorLight tiltLight, Storage::SensorLight touchLight) {
  led::render(s,effect,now,fake::pixels,16,epoch,touch,0,0,tiltLight,touchLight);
}
} namespace ble {
bool begin(CommandHandler command, StatusHandler) { fake::command=command; return true; }
void service(uint32_t) {}
void emit(const char* line) { fake::messages.push_back(line); }
bool subscribed() { return fake::connected; }
bool connected() { return fake::connected; }
void raw(const SensorFrame&) {}
void acceleration(const char*) {}
} }
void check(bool value) { if (!value) throw std::runtime_error("runtime check failed"); }
bool has(const std::string& value) { return std::find(fake::messages.begin(),fake::messages.end(),value)!=fake::messages.end(); }
void command(const char* text, const char* response) {
  fake::messages.clear(); fake::command(text); check(has(response));
}
void run(unsigned cycles=80) { for (unsigned i=0;i<cycles;++i) { fake::now+=100; rhea::tick(); } }
int main() {
  rhea::begin();
  command("PING","PONG");
  command("MOTION ALIGN 0 0 1000","ERR MOTION SENSOR");
  command("MOTION ALIGN 3000 0 1000","ERR MOTION ALIGN");
  fake::motionSensor=true;
  command("MOTION ALIGN 630 -590 510","OK MOTION");
  command("STATUS","MOTION X 630");
  check(has("MOTION Y -590") && has("MOTION Z 510") && has("MOTION READY"));
  rhea::Storage motionSettings; check(motionSettings.begin("123456789ABC"));
  check(motionSettings.data().motionReference[0]==630 &&
        motionSettings.data().motionReference[1]==-590 &&
        motionSettings.data().motionReference[2]==510);
  command("FILTER MEDIAN 4","ERR FILTER");
  command("FILTER MEDIAN 5","OK FILTER MEDIAN");
  command("FILTER AVERAGE 10","OK FILTER AVERAGE");
  command("DEBOUNCE 400","OK DEBOUNCE");
  command("TOUCH 12 6","OK TOUCH");
  command("TOUCH 0 0","ERR TOUCH");
  command("MODEL BINARY","ERR MODEL TOUCH");
  command("LED RGB 255 0 0","OK LED RGB");
  for (const char* pattern : {"SOLID", "RAINBOW", "COLOR_WAVE", "BREATHING", "COMET", "STATIC_GRADIENT", "AURORA", "PROGRESS"}) {
    const std::string effect=std::string("LED FX ")+pattern+" ffffff 123abc 255 255 1 100";
    check(effect.size()<=rhea::protocol::maxCommandBytes);
    command(effect.c_str(),"OK LED FX");
  }
  command("LED OFF","OK LED OFF");
  for (const char* pattern : {"SOLID", "RAINBOW", "COLOR_WAVE", "BREATHING", "COMET", "STATIC_GRADIENT", "AURORA", "PROGRESS"}) {
    const std::string effect=std::string("LED REMIND ")+pattern+" ffffff 123abc 255 255 1 100";
    command(effect.c_str(),"OK LED REMIND");
    check(effect.size()<=rhea::protocol::maxCommandBytes);
  }
  command("LED BASE COMET 123abc 000000 30 100 0 0","OK LED BASE");
  command("LED MODE REMINDERS","OK LED MODE");
  command("LED TOUCH 1","OK LED TOUCH");
  command("LED TCLR FF0000 40","OK LED TCLR");
  command("LED HCLR 00FF00 40","OK LED HCLR");
  command("STATUS","LED TOUCH 1");
  check(std::find(fake::messages.begin(),fake::messages.end(),"LS T FF0000 40")!=fake::messages.end());
  check(std::find(fake::messages.begin(),fake::messages.end(),"LS H 00FF00 40")!=fake::messages.end());
  command("STATUS","LED CONFIG 1");
  check(has("LED MODE REMINDERS") && has("LED TOUCH 1"));
  for (const auto& line : fake::messages) check(line.size()<=20);
  command("LED OFF","OK LED OFF");
  command("LED BRIGHT 30","OK LED BRIGHT");
  command("STATUS","LED STATE OFF");
  check(has("LED AUTO OFF"));
  command("LED AUTO","OK LED AUTO");
  command("STATUS","LED AUTO ON");
  command("LED OFF","OK LED OFF");
  for (const char* invalid : {"LED RGB 256 0 0", "LED RGB -1 0 0", "LED BRIGHT 999"}) command(invalid,"ERR RANGE 0..255");
  for (const char* invalid : {"LED RGB 1 2 3 extra", "LED RGB 999999999999999999999 2 3", "PROGRESS 999999999999 0", "ACK -0000001", "HALLO"}) command(invalid,"ERR COMMAND");
  command("RAW INTERVAL 99","ERR RAW INTERVAL");
  command("CAL SAVE","ERR CAL MODEL");
  command("CAL START","OK CAL START");
  command("MOTION ALIGN 0 0 1000","ERR MOTION STATE");
  command("CAL POINT 200","ERR CAL ORDER");
  for (unsigned ml : {0,200,400,600,800,1000}) {
    fake::volume=ml;
    const std::string cmd="CAL POINT "+std::to_string(ml);
    command(cmd.c_str(),"OK CAL POINT"); run(); check(has(cmd));
  }
  command("CAL SAVE","OK CAL SAVE"); run();
  rhea::Storage inspect; check(inspect.begin("123456789ABC")); check(inspect.data().calibration.count==6);
  check(inspect.data().electrodeCalibration.dryValid && inspect.data().electrodeCalibration.wetValid);
  check(inspect.data().motionReference[0]==630 && inspect.data().motionReference[1]==-590 &&
        inspect.data().motionReference[2]==510);
  command("CAL START","OK CAL START"); command("CAL ABORT","OK CAL ABORT"); command("CAL STATUS","CAL READY"); run();
  fake::volume=600; run();
  check(inspect.begin("123456789ABC") && inspect.data().eventCount==1);
  check(inspect.data().events[0].kind==rhea::EventKind::Removal && inspect.data().events[0].epochSeconds==0);
  check(has("T,00000001,00000000"));
  command("ACK 00000001","OK ACK"); command("ACK 00000001","OK ACK"); command("ACK 0000DEAD","ERR ACK");
  fake::connected=false; fake::volume=1000; run();
  check(inspect.begin("123456789ABC") && inspect.data().eventCount==1 && inspect.data().events[0].kind==rhea::EventKind::Refill);
  fake::connected=true; run(); check(has("E,00000002,R,400"));
  command("ACK 00000002","OK ACK");
  fake::sensor=false; run(2); fake::volume=0; fake::sensor=true; run();
  check(inspect.begin("123456789ABC") && inspect.data().eventCount==0);
  command("STATUS","WARN VERIFY SENSOR"); command("CAL VERIFY","OK CAL VERIFY");
  command("TIME 1796068800","OK TIME"); command("ZONE 60","OK ZONE");
  command("GOAL 2000","OK GOAL"); command("PROGRESS 20787 2100","OK PROGRESS");
  command("QUIET 1320 480","OK QUIET"); command("REMINDER 60","OK REMINDER");
  for (const auto& line : fake::messages) check(line.size()<=20);
  command("QUIET 0 0","OK QUIET"); command("LED MODE REMINDERS","OK LED MODE");
  command("LED TOUCH 1","OK LED TOUCH");
  for (unsigned channel=0;channel<12;++channel) {
    fake::touchMask=0; run(8);
    check(std::all_of(fake::pixels,fake::pixels+16,[](uint32_t pixel) { return pixel==0; }));
    fake::touchMask=uint16_t(1U<<channel); run(1);
    check(std::any_of(fake::pixels,fake::pixels+16,[](uint32_t pixel) { return pixel!=0; }));
    run(8); // Held touch stays visible.
    check(std::any_of(fake::pixels,fake::pixels+16,[](uint32_t pixel) { return pixel!=0; }));
  }
  command("LED TOUCH 0","OK LED TOUCH"); fake::touchMask=0; run(1); fake::touchMask=0xfff; run(1);
  check(std::all_of(fake::pixels,fake::pixels+16,[](uint32_t pixel) { return pixel==0; }));
  for (const char* invalid : {"LED MODE INVALID", "LED TOUCH 2", "LED REMIND COMET ffffff 000000 30 0 1 0", "LED BASE SOLID ffffff 000000 30 100 1 0 EXTRA"}) {
    fake::messages.clear(); fake::command(invalid);
    check(std::any_of(fake::messages.begin(),fake::messages.end(),[](const std::string& line) { return line.find("ERR ")==0; }));
  }
  command("LED BASE SOLID ff0000 000000 64 100 1 0","OK LED BASE");
  command("LED REMIND SOLID 0000ff 000000 64 100 1 0","OK LED REMIND");
  command("LED MODE CONTINUOUS","OK LED MODE");
  command("GOAL 6000","OK GOAL"); fake::volume=600; run();
  command("REMINDER 1","OK REMINDER");
  run(599); check(fake::pixels[0]==0x400000);
  run(1); check(fake::pixels[0]==0x000040);
  run(50); check(fake::pixels[0]==0x400000);
  command("LED MODE REMINDERS","OK LED MODE"); command("DRANK 100","OK DRANK");
  run(1); check(fake::pixels[0]==0);
  run(599); check(fake::pixels[0]==0x000040);
  run(50); check(fake::pixels[0]==0);
  command("LED MODE OFF","OK LED MODE"); run(600); check(fake::pixels[0]==0);
  rhea::Storage saved; check(saved.begin("123456789ABC"));
  check(saved.data().settings.reminderLight.blue==255 && saved.data().settings.red==255);
  command("CAL START","OK CAL START");
  for (unsigned ml : {0U,200U,400U,600U}) {
    fake::volume=ml;
    const std::string cmd="CAL POINT "+std::to_string(ml);
    command(cmd.c_str(),"OK CAL POINT"); run(); check(has(cmd));
  }
  command("CAL SAVE","OK CAL SAVE");
  command("CAL STATUS","CAL READY"); check(has("CAL FULL 600"));
  check(saved.begin("123456789ABC") && saved.data().calibration.count==4);
  check(saved.data().electrodeCalibration.wetFiltered[0]==740);
  command("CAL FREE 128","OK CAL FREE");
  for (unsigned ml : {650U,150U,300U,150U}) {
    fake::volume=ml;
    const std::string cmd="CAL POINT "+std::to_string(ml);
    command(cmd.c_str(),"OK CAL POINT"); run(); check(has(cmd));
  }
  command("CAL DROP 300","OK CAL DROP");
  command("CAL LIST","CAL MASK 128"); check(has("CAL ML 150") && has("CAL ML 650") && !has("CAL ML 300"));
  command("CAL READ 150 7","CP 0967 3110 3200 00");
  command("CAL SAVE","OK CAL SAVE");
  command("CAL FREE 1","OK CAL FREE"); command("CAL ABORT","OK CAL ABORT");
  command("CAL STATUS","CAL READY");
  check(saved.begin("123456789ABC") && saved.data().calibration.freeMode() && saved.data().calibration.channels()==128);
  std::cout << "PASS runtime: commands, guided calibration, preservation on abort, offline events, ACK replay, sensor recovery and settings\n";
}
