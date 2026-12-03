#include "processing.h"
#include "storage.h"
#include "config.h"
#include "led_effects.h"
#include "Preferences.h"
#include <iostream>
#include <stdexcept>
#include <cmath>
#include <cstring>
#include <functional>

using namespace rhea;
void check(bool value) { if (!value) throw std::runtime_error("check failed"); }
Calibration model() {
  Calibration c{}; c.count = 6;
  for (unsigned p=0; p<6; ++p) {
    auto& point = c.points[p]; point.volumeMl = uint16_t(p*200);
    for (size_t i=0; i<Channels; ++i) { point.delta[i] = p*20.f; point.baseline[i] = 800; }
    point.touchMask = p ? 0xfff : 0;
  }
  return c;
}
Measurement atVolume(float ml) {
  Measurement m{}; m.valid = true; m.stable = true; m.raw.available = true;
  for (size_t i=0; i<Channels; ++i) { m.delta[i]=ml/10; m.raw.baseline[i]=800; m.raw.filtered[i]=uint16_t(800-ml/10); }
  return m;
}
int main() {
  unsigned passed=0;
  auto test = [&](const char* name, const std::function<void()>& run) {
    try { run(); ++passed; std::cout << "PASS " << name << '\n'; }
    catch (...) { std::cerr << "FAIL " << name << '\n'; throw; }
  };
  ProcessingConfig config;
  test("empty, 200 ml, full and empirical interpolation", [&] {
    auto c=model(); check(validateCalibration(c,config));
    for (float ml : {0.f, 200.f, 350.f, 1000.f}) {
      auto e=estimateVolume(atVolume(ml),c,config,Orientation::Upright);
      check(e.available && std::fabs(e.volumeMl-ml)<.1f && e.uncertaintyMl>=100);
    }
  });
  test("nonlinear bottle volume follows calibration, not height", [&] {
    auto c=model(); c.points[1].volumeMl=100;
    auto e=estimateVolume(atVolume(100),c,config,Orientation::Upright);
    check(e.available && std::fabs(e.volumeMl-50)<.1f);
  });
  test("binary and combined models reject indistinguishable feature patterns", [&] {
    auto c=model(); auto m=atVolume(1000); m.debouncedMask=0xfff;
    check(!estimateVolume(m,c,config,Orientation::Upright,Model::Binary).available);
    for (unsigned p=0;p<c.count;++p) c.points[p].touchMask=uint16_t((1U<<p)-1);
    m=atVolume(400); m.debouncedMask=3;
    check(estimateVolume(m,c,config,Orientation::Upright,Model::Binary).available);
    auto combined=estimateVolume(m,c,config,Orientation::Upright,Model::Combined);
    check(combined.available && std::fabs(combined.volumeMl-400)<.1f);
  });
  test("missing, ambiguous and corrupted calibration", [&] {
    auto c=model(); c.points[2]=c.points[1]; c.points[2].volumeMl=400;
    check(!validateCalibration(c,config));
    check(!estimateVolume(atVolume(200),Calibration{},config,Orientation::Unknown).available);
    c=model(); c.points[1].delta[0]=NAN; check(!validateCalibration(c,config));
    c=model(); c.enabledMask=0; check(!validateCalibration(c,config));
  });
  test("tilted, moving and disconnected measurements cannot be booked", [&] {
    for (auto orientation : {Orientation::Tilted, Orientation::Horizontal, Orientation::Moving, Orientation::Inverted}) {
      check(!estimateVolume(atVolume(200),model(),config,orientation).available);
    }
    auto m=atVolume(200); m.valid=false;
    check(estimateVolume(m,model(),config,Orientation::Upright).quality==Quality::SensorError);
    check(estimateVolume(atVolume(200),model(),config,Orientation::Unknown).available);
  });
  test("baseline drift and out-of-model disturbances fail closed", [&] {
    auto m=atVolume(400); m.raw.baseline[0]+=100;
    check(!estimateVolume(m,model(),config,Orientation::Upright).available);
    m=atVolume(400); m.delta[0]+=100;
    check(!estimateVolume(m,model(),config,Orientation::Upright).available);
  });
  test("single-channel pulse, debounce and sustained instability", [&] {
    SignalProcessor p; SensorFrame f{}; f.available=true;
    for (size_t i=0;i<Channels;++i) { f.baseline[i]=800; f.filtered[i]=800; }
    Measurement m;
    for (unsigned n=0;n<30;++n) { f.timestampMs=n*100; m=p.update(f,config); }
    check(m.stable);
    f.touchMask=1; f.filtered[0]=700; f.timestampMs+=100; m=p.update(f,config);
    check(!m.stable && !m.debouncedMask);
    f.touchMask=0; f.filtered[0]=800; f.timestampMs+=100; m=p.update(f,config); check(!m.debouncedMask);
    for (unsigned n=0;n<30;++n) { f.filtered[0]=n%2 ? 750 : 800; f.timestampMs+=100; check(!p.update(f,config).stable); }
    f.available=false; check(!p.update(f,config).valid);
  });
  test("calibration requires twenty consecutive stable measurements", [&] {
    CalibrationCapture capture; CalibrationPoint point;
    capture.start(200); auto m=atVolume(200);
    for (unsigned n=0;n<19;++n) check(!capture.add(m,config));
    check(!capture.finish(point,config)); check(capture.add(m,config));
    check(capture.finish(point,config) && point.volumeMl==200 && point.noise==0);
    capture.start(400); m.stable=false; check(!capture.add(m,config));
  });
  test("disabled electrodes cannot destabilize calibration", [&] {
    ProcessingConfig one=config; one.enabledMask=1;
    CalibrationCapture capture; CalibrationPoint point; capture.start(0);
    auto m=atVolume(0);
    for (unsigned n=0;n<20;++n) { m.debouncedMask=n%2 ? 2 : 0; m.raw.filtered[1]=65535; capture.add(m,one); }
    check(capture.finish(point,one) && point.delta[1]==0 && point.touchMask==0);
  });
  test("configured geometry warns without asserting unmeasured positions", [&] {
    ProcessingConfig layout=config; layout.positions[0]={0,0,10}; layout.positions[1]={20,0,10};
    SignalProcessor p; SensorFrame f{}; f.available=true; f.touchMask=2;
    for (size_t i=0;i<Channels;++i) f.baseline[i]=f.filtered[i]=800;
    Measurement m;
    for (unsigned n=0;n<30;++n) { f.timestampMs=n*100; m=p.update(f,layout); }
    check(m.layoutWarning && m.stable);
    SignalProcessor unknown;
    for (unsigned n=0;n<30;++n) { f.timestampMs=n*100; m=unknown.update(f,config); }
    check(!m.layoutWarning);
  });
  test("removal, refill, cumulative small changes and duplicate suppression", [&] {
    EventDetector d; BottleEvent event; Estimate e; e.available=true; e.quality=Quality::Estimated; e.volumeMl=1000; e.uncertaintyMl=25;
    check(!d.update(e,0,config,event));
    e.volumeMl=980; check(!d.update(e,100,config,event));
    e.volumeMl=960; check(!d.update(e,200,config,event));
    e.volumeMl=900; check(!d.update(e,300,config,event));
    check(d.update(e,2000,config,event) && event.kind==EventKind::Removal && event.amountMl==100);
    check(!d.update(e,4000,config,event));
    e.volumeMl=1000; check(!d.update(e,4100,config,event));
    check(d.update(e,6000,config,event) && event.kind==EventKind::Refill);
    e.available=false; e.quality=Quality::SensorError; check(!d.update(e,7000,config,event));
    e.available=true; e.quality=Quality::Estimated; e.volumeMl=0; check(!d.update(e,9000,config,event));
  });
  test("motion, shaking, missing axis and configurable installation", [&] {
    MotionConfig c; check(classifyMotion(0,0,1000,c).orientation==Orientation::Unknown);
    c.uprightAxis=2; check(classifyMotion(0,0,1000,c).orientation==Orientation::Upright);
    check(classifyMotion(1000,0,0,c).orientation==Orientation::Horizontal);
    check(classifyMotion(0,0,-1000,c).orientation==Orientation::Inverted);
    check(classifyMotion(0,0,1800,c).orientation==Orientation::Moving);
    c.uprightSign=-1; check(classifyMotion(0,0,-1000,c).orientation==Orientation::Upright);
  });
  test("quiet hours, goal, calibration and missing clock suppress reminders", [&] {
    UserSettings s; s.reminderMinutes=1; Reminder r;
    check(!r.due(120000,0,s,false,false));
    check(!r.due(120000,1609459200,s,false,false));
    check(!r.due(120000,1609502400,s,true,false));
    check(!r.due(120000,1609502400,s,false,true));
    check(r.due(120000,1609502400,s,false,false));
    check(!r.due(120001,1609502400,s,false,false));
    check(inQuietHours(1439,1320,480) && inQuietHours(0,1320,480) && !inQuietHours(720,1320,480));
  });
  test("millis rollover for reminders and LED priorities", [&] {
    UserSettings s; s.reminderMinutes=1; s.quietStart=s.quietEnd=0; Reminder r;
    r.drank(0xfffffff0); check(r.due(60000,0,s,false,false));
    LightArbiter lights; lights.request(LightEffect::Calibration,0xfffffff0,100);
    lights.request(LightEffect::Reminder,0,1000); check(lights.active(10)==LightEffect::Calibration);
    check(lights.active(100)==LightEffect::None);
    lights.request(LightEffect::Error,101,100); check(lights.active(102)==LightEffect::Error);
  });
  test("LED OFF suppresses all signals; reminder-only ignores other signals", [&] {
    UserSettings settings;
    settings.ledOn=false; settings.automaticLights=false; settings.red=255; settings.brightness=64; settings.quietStart=settings.quietEnd=0;
    uint32_t pixels[LED_COUNT]{};
    for (auto signal : {LightEffect::None, LightEffect::Error, LightEffect::Calibration, LightEffect::Event, LightEffect::Reminder}) {
      std::fill(pixels,pixels+LED_COUNT,0xffffff);
      led::render(settings,signal,1250,pixels,LED_COUNT);
      check(std::all_of(pixels,pixels+LED_COUNT,[](uint32_t pixel) { return pixel==0; }));
      settings.automaticLights=true;
      led::render(settings,signal,1250,pixels,LED_COUNT);
      check(std::any_of(pixels,pixels+LED_COUNT,[](uint32_t pixel) { return pixel!=0; }) == (signal==LightEffect::Reminder));
      settings.automaticLights=false;
    }
  });
  test("reverse comet wraps without writing outside the LED buffer", [&] {
    struct GuardedPixels { uint32_t before; uint32_t values[LED_COUNT]; uint32_t after; };
    GuardedPixels pixels{0x12345678, {}, 0x87654321};
    UserSettings settings;
    settings.quietStart=settings.quietEnd=0;
    settings.ledOn = true; settings.ledPattern = UserSettings::LedPattern::Comet;
    settings.red = 255; settings.brightness = 255; settings.effectSpeed = 100;
    settings.effectDirection = 0; settings.cometTail = 5;
    led::render(settings, LightEffect::None, 1250, pixels.values, LED_COUNT);
    check(pixels.before == 0x12345678 && pixels.after == 0x87654321);
    check((pixels.values[12] >> 16) == 64 && (pixels.values[13] >> 16) == 1);
  });
  test("every reminder profile overrides the base and quiet hours silence all lights", [&] {
    UserSettings s; s.ledOn=true; s.automaticLights=true; s.red=255; s.brightness=64;
    s.touchFeedback=true; s.quietStart=s.quietEnd=0;
    uint32_t base[LED_COUNT]{}, reminder[LED_COUNT]{}, expected[LED_COUNT]{};
    led::render(s,LightEffect::None,1250,base,LED_COUNT);
    for (uint8_t pattern=0;pattern<8;++pattern) {
      s.reminderLight={pattern,0,0,255,64,0,255,0,150,0,50};
      UserSettings matching=s; matching.ledPattern=static_cast<UserSettings::LedPattern>(pattern);
      matching.red=0; matching.green=0; matching.blue=255;
      matching.secondaryRed=0; matching.secondaryGreen=255; matching.secondaryBlue=0;
      matching.effectSpeed=150; matching.effectDirection=0; matching.progress=50;
      led::render(matching,LightEffect::None,1250,expected,LED_COUNT);
      led::render(s,LightEffect::Reminder,1250,reminder,LED_COUNT,0,0xfff);
      check(std::equal(reminder,reminder+LED_COUNT,expected));
      led::render(s,LightEffect::None,1250,reminder,LED_COUNT);
      check(std::equal(reminder,reminder+LED_COUNT,base));
    }
    s.quietStart=1320; s.quietEnd=480;
    for (uint32_t epoch : {0U,1609459200U,1609459200U+23*3600}) {
      led::render(s,LightEffect::Reminder,1250,reminder,LED_COUNT,epoch,0xfff);
      check(std::all_of(reminder,reminder+LED_COUNT,[](uint32_t pixel) { return pixel==0; }));
    }
    led::render(s,LightEffect::Reminder,1250,reminder,LED_COUNT,1609459200U+12*3600,0xfff);
    check(std::any_of(reminder,reminder+LED_COUNT,[](uint32_t pixel) { return pixel!=0; }));
    s.utcOffsetMinutes=120;
    led::render(s,LightEffect::None,1250,reminder,LED_COUNT,1609459200U+21*3600,0xfff);
    check(std::all_of(reminder,reminder+LED_COUNT,[](uint32_t pixel) { return pixel==0; }));
  });
  test("touch feedback identifies all twelve channels and supports simultaneous touches", [&] {
    UserSettings s; s.quietStart=s.quietEnd=0; s.touchFeedback=true; s.brightness=64;
    uint32_t pixels[LED_COUNT]{}; uint32_t colors[Channels]{};
    for (size_t channel=0;channel<Channels;++channel) {
      led::render(s,LightEffect::None,0,pixels,LED_COUNT,0,uint16_t(1U<<channel));
      for (size_t i=0;i<LED_COUNT;++i) {
        check((pixels[i]!=0)==(i*Channels/LED_COUNT==channel));
        if (pixels[i]) colors[channel]=pixels[i];
      }
      for (size_t previous=0;previous<channel;++previous) check(colors[channel]!=colors[previous]);
    }
    led::render(s,LightEffect::None,0,pixels,LED_COUNT,0,0xfff);
    check(std::all_of(pixels,pixels+LED_COUNT,[](uint32_t pixel) { return pixel!=0; }));
    s.touchFeedback=false;
    led::render(s,LightEffect::None,0,pixels,LED_COUNT,0,0xfff);
    check(std::all_of(pixels,pixels+LED_COUNT,[](uint32_t pixel) { return pixel==0; }));
  });
  test("both legacy journal layouts migrate without losing calibration or events", [&] {
    for (size_t oldSettingsSize : {size_t(16),size_t(24)}) {
      fake::nvs.clear(); Storage source; check(source.begin("123456789ABC")); check(source.calibration(model()));
      UserSettings configured; configured.red=42; configured.ledOn=true; configured.automaticLights=false;
      configured.ledPattern=UserSettings::LedPattern::Comet; configured.effectSpeed=170;
      check(source.settings(configured));
      BottleEvent event; event.amountMl=123; check(source.append(event)); check(source.progress(20787,456));
      const auto& original=source.data();
      const auto* start=reinterpret_cast<const unsigned char*>(&original);
      std::vector<unsigned char> bytes(start,start+sizeof(original));
      const size_t offset=offsetof(PersistentData,settings);
      bytes.erase(bytes.begin()+offset+oldSettingsSize,bytes.begin()+offset+sizeof(UserSettings));
      uint32_t version=1; std::memcpy(bytes.data(),&version,sizeof(version));
      uint32_t checksum=2166136261U;
      for (size_t i=0;i<bytes.size()-4;++i) checksum=(checksum^bytes[i])*16777619U;
      std::memcpy(bytes.data()+bytes.size()-4,&checksum,4);
      fake::nvs.clear(); fake::nvs[original.generation&1 ? "slot1" : "slot0"]=bytes;
      Storage migrated; check(migrated.begin("123456789ABC") && !migrated.recoveredInvalidData());
      check(migrated.data().version==2 && migrated.data().calibration.count==6);
      check(migrated.data().settings.red==42 && migrated.data().settings.ledOn);
      if (oldSettingsSize==24) check(migrated.data().settings.ledPattern==UserSettings::LedPattern::Comet && migrated.data().settings.effectSpeed==170);
      check(!migrated.data().settings.touchFeedback && migrated.data().settings.reminderLight.pattern==3);
      check(migrated.data().eventCount==1 && migrated.data().events[0].amountMl==123 && migrated.data().nextEventId==2);
      check(migrated.data().confirmedTodayMl==456);
      UserSettings updated=migrated.data().settings; updated.touchFeedback=true;
      check(migrated.settings(updated));
      Storage reboot; check(reboot.begin("123456789ABC") && reboot.data().settings.touchFeedback && reboot.data().eventCount==1);
    }
  });
  test("persistent restart, full buffer, ACK retries and failed writes", [&] {
    fake::nvs.clear(); Storage s; check(s.begin("123456789ABC")); check(s.calibration(model()));
    for (unsigned n=0;n<EventCapacity;++n) { BottleEvent event; event.amountMl=100; check(s.append(event) && event.id==n+1); }
    BottleEvent overflow; overflow.amountMl=200; check(!s.append(overflow));
    Storage reboot; check(reboot.begin("123456789ABC") && reboot.data().eventCount==EventCapacity && reboot.data().calibration.count==6);
    check(reboot.acknowledge(1)); check(reboot.acknowledge(1)); check(!reboot.acknowledge(1000));
    check(reboot.append(overflow) && overflow.id==33);
    fake::failWrite=true; UserSettings changed; changed.goalMl=3000;
    check(!reboot.settings(changed) && reboot.data().settings.goalMl==2000);
    check(reboot.progress(20787,2100)); Storage next; check(next.begin("123456789ABC") && next.data().confirmedTodayMl==2100);
  });
  test("journal corruption preserves readable calibration and blocks ID reuse", [&] {
    Storage s; check(s.begin("123456789ABC"));
    const char* newest=s.data().generation&1 ? "slot1" : "slot0";
    fake::nvs[newest][0]^=1;
    Storage recovered; check(!recovered.begin("123456789ABC") && !recovered.ready() && recovered.recoveredInvalidData());
    BottleEvent event; event.amountMl=100; check(!recovered.append(event));
    Storage other; check(!other.begin("000000000000"));
  });
  test("hardware revision changes invalidate only calibration and preserve event IDs", [&] {
    fake::nvs.clear(); Storage s; check(s.begin("123456789ABC")); check(s.calibration(model()));
    BottleEvent event; event.amountMl=100; check(s.append(event));
    PersistentData old=s.data(); old.hardwareRevision=99; old.checksum=storageChecksum(old);
    const char* newest=old.generation&1 ? "slot1" : "slot0";
    const auto* start=reinterpret_cast<const unsigned char*>(&old);
    fake::nvs[newest]=std::vector<unsigned char>(start,start+sizeof(old));
    Storage changed; check(changed.begin("123456789ABC"));
    check(changed.data().calibration.count==0 && changed.data().eventCount==1 && changed.data().nextEventId==2);
    check(changed.data().hardwareRevision==1 && changed.data().events[0].id==1);
  });
  std::cout << passed << " firmware simulation groups passed\n";
}
