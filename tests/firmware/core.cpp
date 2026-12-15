#include "processing.h"
#include "storage.h"
#include "config.h"
#include "led_effects.h"
#include "Preferences.h"
#include <iostream>
#include <stdexcept>
#include <cmath>
#include <cstring>
#include <cstddef>
#include <functional>

using namespace rhea;
void check(bool value) { if (!value) throw std::runtime_error("check failed"); }
struct LegacySettingsV1 {
  uint16_t goalMl=2000, reminderMinutes=0, quietStart=1320, quietEnd=480;
  int16_t utcOffsetMinutes=0;
  uint8_t red=0, green=0, blue=0, brightness=30;
  bool ledOn=false, automaticLights=true;
};
struct EffectSettingsV1 {
  uint16_t goalMl=2000, reminderMinutes=0, quietStart=1320, quietEnd=480;
  int16_t utcOffsetMinutes=0;
  uint8_t red=0, green=0, blue=0, brightness=30;
  bool ledOn=false, automaticLights=true;
  UserSettings::LedPattern ledPattern=UserSettings::LedPattern::Solid;
  uint8_t secondaryRed=0, secondaryGreen=100, secondaryBlue=255;
  uint8_t effectSpeed=100, effectDirection=1, cometTail=5, progress=0;
};
template<class Settings>
struct LegacyRecordV1 {
  uint32_t version=1, hardwareRevision=0, generation=0;
  char deviceId[13]{};
  Calibration calibration{};
  Settings settings{};
  BottleEvent events[EventCapacity]{};
  uint32_t nextEventId=1, progressDay=0, confirmedTodayMl=0;
  uint8_t eventCount=0;
  bool eventGap=false;
  uint32_t checksum=0;
};
struct PersistentDataV2 {
  uint32_t version=2, hardwareRevision=0, generation=0;
  char deviceId[13]{};
  Calibration calibration{};
  UserSettings settings{};
  BottleEvent events[EventCapacity]{};
  uint32_t nextEventId=1, progressDay=0, confirmedTodayMl=0;
  uint8_t eventCount=0;
  bool eventGap=false;
  uint32_t checksum=0;
};
struct PersistentDataV3 {
  uint32_t version=3, hardwareRevision=0, generation=0;
  char deviceId[13]{};
  Calibration calibration{};
  ElectrodeCalibration electrodeCalibration{};
  UserSettings settings{};
  BottleEvent events[EventCapacity]{};
  uint32_t nextEventId=1, progressDay=0, confirmedTodayMl=0;
  uint8_t eventCount=0;
  bool eventGap=false;
  uint32_t checksum=0;
};
struct PersistentDataV4 {
  uint32_t version=4, hardwareRevision=0, generation=0;
  char deviceId[13]{};
  Calibration calibration{};
  ElectrodeCalibration electrodeCalibration{};
  UserSettings settings{};
  int8_t motionAxis=-1, motionSign=1;
  BottleEvent events[EventCapacity]{};
  uint32_t nextEventId=1, progressDay=0, confirmedTodayMl=0;
  uint8_t eventCount=0;
  bool eventGap=false;
  uint32_t checksum=0;
};
template<class Record>
void setChecksum(Record& record) {
  const auto* bytes=reinterpret_cast<const unsigned char*>(&record);
  uint32_t checksum=2166136261U;
  for (size_t i=0;i<offsetof(Record,checksum);++i) checksum=(checksum^bytes[i])*16777619U;
  record.checksum=checksum;
}
Calibration model() {
  Calibration c{}; c.count = 6;
  for (unsigned p=0; p<6; ++p) {
    auto& point = c.points[p]; point.volumeMl = uint16_t(p*200);
    for (size_t i=0; i<Channels; ++i) { point.filtered[i] = 800.f-p*40.f; point.baseline[i] = 800; }
    point.touchMask = p ? 0xfff : 0;
  }
  return c;
}
ElectrodeCalibration electrodes() {
  ElectrodeCalibration c{}; c.dryValid = c.wetValid = true;
  for (size_t i=0; i<Channels; ++i) { c.dryFiltered[i] = 800; c.wetFiltered[i] = 600; }
  return c;
}
Measurement atVolume(float ml) {
  Measurement m{}; m.valid = true; m.stable = true; m.raw.available = true;
  for (size_t i=0; i<Channels; ++i) { m.filtered[i]=800-ml/5; m.raw.baseline[i]=800; m.raw.filtered[i]=uint16_t(800-ml/5); }
  return m;
}
int main() {
  unsigned passed=0;
  auto test = [&](const char* name, const std::function<void()>& run) {
    try { run(); ++passed; std::cout << "PASS " << name << '\n'; }
    catch (...) { std::cerr << "FAIL " << name << '\n'; throw; }
  };
  ProcessingConfig config;
  test("free single electrode: partial range, ambiguous branches and plateau", [&] {
    ProcessingConfig cfg; cfg.enabledMask=128;
    Calibration c; c.enabledMask=Calibration::FreeMode | 128; c.count=2;
    c.points[0].volumeMl=100; c.points[0].filtered[7]=350;
    c.points[1].volumeMl=500; c.points[1].filtered[7]=750;
    Measurement m; m.valid=m.stable=true; m.filtered[7]=550;
    auto estimate = [&] { return estimateVolume(m,c,{},cfg,Orientation::Unknown); };
    check(estimate().available && std::fabs(estimate().volumeMl-300)<.1f);
    m.filtered[7]=100; check(!estimate().available);
    c.count=3; c.points[2]=c.points[0]; c.points[2].volumeMl=900;
    m.filtered[7]=550; check(!estimate().available);
    c.points[2].filtered[7]=750; m.filtered[7]=750; check(!estimate().available);
  });
  test("empty, 200 ml, full and empirical interpolation", [&] {
    auto c=model(); check(validateCalibration(c,config));
    for (float ml : {0.f, 200.f, 350.f, 1000.f}) {
      auto e=estimateVolume(atVolume(ml),c,electrodes(),config,Orientation::Upright);
      check(e.available && std::fabs(e.volumeMl-ml)<.1f && e.uncertaintyMl>=100);
    }
  });
  test("nonlinear bottle volume follows calibration, not height", [&] {
    auto c=model(); c.points[1].volumeMl=100;
    auto e=estimateVolume(atVolume(100),c,electrodes(),config,Orientation::Upright);
    check(e.available && std::fabs(e.volumeMl-50)<.1f);
  });
  test("touch bits do not affect filtered-value estimates", [&] {
    auto c=model(); auto m=atVolume(400); m.debouncedMask=0;
    const auto untouched=estimateVolume(m,c,electrodes(),config,Orientation::Upright);
    m.debouncedMask=0xfff;
    const auto touched=estimateVolume(m,c,electrodes(),config,Orientation::Upright);
    check(untouched.available && touched.available && std::fabs(untouched.volumeMl-touched.volumeMl)<.1f);
    check(!estimateVolume(m,c,electrodes(),config,Orientation::Upright,Model::Combined).available);
  });
  test("missing, ambiguous and corrupted calibration", [&] {
    auto c=model(); c.points[2]=c.points[1]; c.points[2].volumeMl=400;
    check(!validateCalibration(c,config));
    check(!estimateVolume(atVolume(200),Calibration{},electrodes(),config,Orientation::Unknown).available);
    c=model(); c.points[1].filtered[0]=NAN; check(!validateCalibration(c,config));
    c=model(); c.enabledMask=0; check(!validateCalibration(c,config));
  });
  test("dry and wet references are required and independently validate each channel", [&] {
    auto c=electrodes(); check(validateElectrodeCalibration(c,config));
    c.wetFiltered[5]=799; check(!validateElectrodeCalibration(c,config));
    c=electrodes(); c.dryValid=false;
    check(!validateElectrodeCalibration(c,config));
    auto e=estimateVolume(atVolume(500),model(),ElectrodeCalibration{},config,Orientation::Upright);
    check(!e.available && e.quality==Quality::CalibrationRequired);
  });
  test("tilted, moving and disconnected measurements cannot be booked", [&] {
    for (auto orientation : {Orientation::Tilted, Orientation::Horizontal, Orientation::Moving, Orientation::Inverted}) {
      check(!estimateVolume(atVolume(200),model(),electrodes(),config,orientation).available);
    }
    auto m=atVolume(200); m.valid=false;
    check(estimateVolume(m,model(),electrodes(),config,Orientation::Upright).quality==Quality::SensorError);
    check(estimateVolume(atVolume(200),model(),electrodes(),config,Orientation::Unknown).available);
  });
  test("dynamic baseline is diagnostic-only while out-of-model values fail closed", [&] {
    auto m=atVolume(400); m.raw.baseline[0]+=100;
    check(estimateVolume(m,model(),electrodes(),config,Orientation::Upright).available);
    m=atVolume(400); m.filtered[0]+=600;
    check(!estimateVolume(m,model(),electrodes(),config,Orientation::Upright).available);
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
  test("touch diagnostics require the configured debounce duration", [&] {
    SignalProcessor p; SensorFrame f{}; f.available=true;
    for (size_t i=0;i<Channels;++i) f.baseline[i]=f.filtered[i]=800;
    Measurement m;
    for (unsigned n=0;n<20;++n) { f.timestampMs=n*50; m=p.update(f,config); }
    f.touchMask=1;
    for (unsigned n=0;n<8;++n) { f.timestampMs+=50; m=p.update(f,config); check(!m.debouncedMask); }
    f.timestampMs+=50; m=p.update(f,config);
    check(m.debouncedMask==1);
    f.touchMask=0;
    for (unsigned n=0;n<8;++n) { f.timestampMs+=50; m=p.update(f,config); check(m.debouncedMask==1); }
    f.timestampMs+=50; m=p.update(f,config);
    check(m.debouncedMask==0);
  });
  test("median and moving-average filters suppress a short pulse", [&] {
    SignalProcessor p; SensorFrame f{}; f.available=true;
    for (size_t i=0;i<Channels;++i) f.baseline[i]=800;
    Measurement m;
    for (unsigned n=0;n<20;++n) {
      f.filtered[0]=800; f.timestampMs=n*50; m=p.update(f,config);
    }
    const float settled=m.filtered[0];
    f.filtered[0]=500; f.timestampMs+=50; m=p.update(f,config);
    check(std::fabs(m.filtered[0]-settled)<1 && m.raw.fluctuation[0]==300 && !m.stable);
    for (unsigned n=0;n<10;++n) { f.filtered[0]=800; f.timestampMs+=50; m=p.update(f,config); }
    check(std::fabs(m.filtered[0]-settled)<1 && m.raw.fluctuation[0]==0 && !m.stable);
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
    check(capture.finish(point,one) && point.filtered[1]==0 && point.touchMask==0);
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
  test("motion reference tolerance, filtering and installation-independent calibration", [&] {
    MotionConfig c; check(classifyMotion(0,0,1000,c).orientation==Orientation::Unknown);
    c.referenceValid=true; c.reference[0]=630; c.reference[1]=-590; c.reference[2]=510;
    check(classifyMotion(630,-590,510,c).orientation==Orientation::Upright);
    check(classifyMotion(655,-615,535,c).orientation==Orientation::Upright);
    check(classifyMotion(656,-590,510,c).orientation==Orientation::Tilted);
    c.reference[0]=0; c.reference[1]=0; c.reference[2]=1000;
    check(classifyMotion(1000,0,0,c).orientation==Orientation::Horizontal);
    check(classifyMotion(0,0,-1000,c).orientation==Orientation::Inverted);
    check(classifyMotion(0,0,1800,c).orientation==Orientation::Moving);
    c.reference[2]=-1000; check(classifyMotion(0,0,-1000,c).orientation==Orientation::Upright);
    check(motionDeltaOutsideTolerance(25,0)==0 && motionDeltaOutsideTolerance(-25,0)==0);
    check(motionDeltaOutsideTolerance(26,0)==1 && motionDeltaOutsideTolerance(-26,0)==-1);
    MotionFilter filter; int input[3]{600,-600,500}, output[3]{};
    filter.update(input,output); check(output[0]==600 && output[1]==-600 && output[2]==500);
    input[0]=900; filter.update(input,output); check(output[0]==900);
    input[0]=610; filter.update(input,output); check(output[0]==610);
    input[0]=590; filter.update(input,output); check(output[0]==610);
    input[0]=605; filter.update(input,output); check(output[0]==605);
    input[0]=900; filter.update(input,output); check(output[0]==610);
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
      check(colors[channel]!=0);
    }
    led::render(s,LightEffect::None,0,pixels,LED_COUNT,0,0xfff);
    check(std::all_of(pixels,pixels+LED_COUNT,[](uint32_t pixel) { return pixel!=0; }));
    s.touchFeedback=false;
    led::render(s,LightEffect::None,0,pixels,LED_COUNT,0,0xfff);
    check(std::all_of(pixels,pixels+LED_COUNT,[](uint32_t pixel) { return pixel==0; }));
  });
  test("sensor colors render independently and survive restart", [&] {
    UserSettings s; s.quietStart=s.quietEnd=0; s.touchFeedback=true;
    uint32_t pixels[LED_COUNT]{};
    const Storage::SensorLight tilt{255,0,0,64}, touch{0,255,0,64};
    led::render(s,LightEffect::None,0,pixels,LED_COUNT,0,1,1000,0,tilt,touch);
    check(pixels[0]==0x004000);
    check(std::any_of(pixels+1,pixels+LED_COUNT,[](uint32_t pixel) { return (pixel&0xff0000)!=0; }));
    fake::nvs.clear(); Storage source; check(source.begin("123456789ABC"));
    check(source.setSensorLight(true,tilt) && source.setSensorLight(false,touch));
    Storage reboot; check(reboot.begin("123456789ABC"));
    check(reboot.tiltLight().red==255 && reboot.touchLight().green==255);
  });
  test("both legacy journal layouts migrate without losing calibration or events", [&] {
    for (size_t oldSettingsSize : {size_t(16),size_t(24)}) {
      fake::nvs.clear(); Storage source; check(source.begin("123456789ABC")); check(source.calibration(model()));
      UserSettings configured; configured.red=42; configured.ledOn=true; configured.automaticLights=false;
      configured.ledPattern=UserSettings::LedPattern::Comet; configured.effectSpeed=170;
      check(source.settings(configured));
      BottleEvent event; event.amountMl=123; check(source.append(event)); check(source.progress(20787,456));
      const auto& original=source.data();
      auto makeLegacy=[&](auto settings) {
        using Settings=decltype(settings);
        LegacyRecordV1<Settings> old{}; old.hardwareRevision=original.hardwareRevision;
        old.generation=original.generation;
        std::memcpy(old.deviceId,original.deviceId,sizeof(old.deviceId));
        old.calibration=original.calibration; old.settings=settings;
        std::memcpy(old.events,original.events,sizeof(old.events));
        old.nextEventId=original.nextEventId; old.progressDay=original.progressDay;
        old.confirmedTodayMl=original.confirmedTodayMl; old.eventCount=original.eventCount;
        old.eventGap=original.eventGap; setChecksum(old);
        const auto* bytes=reinterpret_cast<const unsigned char*>(&old);
        return std::vector<unsigned char>(bytes,bytes+sizeof(old));
      };
      std::vector<unsigned char> bytes;
      if (oldSettingsSize==16) {
        LegacySettingsV1 settings;
        settings.red=42; settings.ledOn=true; settings.automaticLights=false;
        bytes=makeLegacy(settings);
      } else {
        EffectSettingsV1 settings;
        settings.red=42; settings.ledOn=true; settings.automaticLights=false;
        settings.ledPattern=UserSettings::LedPattern::Comet; settings.effectSpeed=170;
        bytes=makeLegacy(settings);
      }
      fake::nvs.clear(); fake::nvs[original.generation&1 ? "slot1" : "slot0"]=bytes;
      Storage migrated; check(migrated.begin("123456789ABC") && !migrated.recoveredInvalidData());
      check(migrated.data().version==5 && migrated.data().calibration.count==6);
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
  test("version two records migrate to the current persistent schema", [&] {
    fake::nvs.clear(); Storage source; check(source.begin("123456789ABC"));
    check(source.calibration(model())); BottleEvent event; event.amountMl=100; check(source.append(event));
    const auto& current=source.data();
    PersistentDataV2 old{}; old.hardwareRevision=current.hardwareRevision; old.generation=current.generation;
    std::memcpy(old.deviceId,current.deviceId,sizeof(old.deviceId)); old.calibration=current.calibration;
    old.settings=current.settings; std::memcpy(old.events,current.events,sizeof(old.events));
    old.nextEventId=current.nextEventId; old.progressDay=current.progressDay;
    old.confirmedTodayMl=current.confirmedTodayMl; old.eventCount=current.eventCount; old.eventGap=current.eventGap;
    setChecksum(old);
    const auto* bytes=reinterpret_cast<const unsigned char*>(&old);
    fake::nvs.clear(); fake::nvs[current.generation&1 ? "slot1" : "slot0"]=
      std::vector<unsigned char>(bytes,bytes+sizeof(old));
    Storage migrated; check(migrated.begin("123456789ABC"));
    check(migrated.data().version==5 && migrated.data().calibration.count==6);
    check(migrated.data().eventCount==1 && !migrated.data().electrodeCalibration.dryValid);
  });
  test("version three records migrate without losing calibration or events", [&] {
    fake::nvs.clear(); Storage source; check(source.begin("123456789ABC"));
    check(source.calibration(model())); BottleEvent event; event.amountMl=100; check(source.append(event));
    const auto& current=source.data();
    PersistentDataV3 old{}; old.hardwareRevision=current.hardwareRevision; old.generation=current.generation;
    std::memcpy(old.deviceId,current.deviceId,sizeof(old.deviceId)); old.calibration=current.calibration;
    old.electrodeCalibration=current.electrodeCalibration; old.settings=current.settings;
    std::memcpy(old.events,current.events,sizeof(old.events)); old.nextEventId=current.nextEventId;
    old.progressDay=current.progressDay; old.confirmedTodayMl=current.confirmedTodayMl;
    old.eventCount=current.eventCount; old.eventGap=current.eventGap; setChecksum(old);
    const auto* bytes=reinterpret_cast<const unsigned char*>(&old);
    fake::nvs.clear(); fake::nvs[current.generation&1 ? "slot1" : "slot0"]=
      std::vector<unsigned char>(bytes,bytes+sizeof(old));
    Storage migrated; check(migrated.begin("123456789ABC"));
    check(migrated.data().version==5 && migrated.data().calibration.count==6);
    check(migrated.data().eventCount==1 && !migrated.data().motionReferenceValid);
  });
  test("version four motion axis migrates to an equivalent acceleration reference", [&] {
    fake::nvs.clear(); Storage source; check(source.begin("123456789ABC"));
    check(source.calibration(model()));
    BottleEvent event; event.amountMl=100; check(source.append(event));
    const auto& current=source.data();
    PersistentDataV4 old{}; old.hardwareRevision=current.hardwareRevision; old.generation=current.generation;
    std::memcpy(old.deviceId,current.deviceId,sizeof(old.deviceId)); old.calibration=current.calibration;
    old.electrodeCalibration=current.electrodeCalibration; old.settings=current.settings;
    old.motionAxis=2; old.motionSign=-1;
    std::memcpy(old.events,current.events,sizeof(old.events)); old.nextEventId=current.nextEventId;
    old.progressDay=current.progressDay; old.confirmedTodayMl=current.confirmedTodayMl;
    old.eventCount=current.eventCount; old.eventGap=current.eventGap; setChecksum(old);
    const auto* bytes=reinterpret_cast<const unsigned char*>(&old);
    fake::nvs.clear(); fake::nvs[current.generation&1 ? "slot1" : "slot0"]=
      std::vector<unsigned char>(bytes,bytes+sizeof(old));
    Storage migrated; check(migrated.begin("123456789ABC"));
    check(migrated.data().version==5 && migrated.data().motionReferenceValid);
    check(migrated.data().motionReference[2]==-1000 && migrated.data().calibration.count==6);
  });
  test("motion alignment persists independently of fill calibration", [&] {
    fake::nvs.clear(); Storage storage; check(storage.begin("123456789ABC"));
    check(!storage.motionAlignment(3000,0,1000) && !storage.motionAlignment(100,100,100));
    check(storage.motionAlignment(630,-590,510));
    Storage reboot; check(reboot.begin("123456789ABC"));
    check(reboot.data().motionReference[0]==630 && reboot.data().motionReference[1]==-590 &&
          reboot.data().motionReference[2]==510 && reboot.data().motionReferenceValid &&
          reboot.data().motionToleranceMg==25);
    check(reboot.data().calibration.count==0);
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
  test("per-electrode dry and wet references persist across restart", [&] {
    fake::nvs.clear(); Storage source; check(source.begin("123456789ABC"));
    check(source.electrodeCalibration(electrodes()));
    Storage reboot; check(reboot.begin("123456789ABC"));
    check(validateElectrodeCalibration(reboot.data().electrodeCalibration,config));
    check(reboot.data().electrodeCalibration.dryFiltered[7]==800 &&
          reboot.data().electrodeCalibration.wetFiltered[7]==600);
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
    check(changed.data().hardwareRevision==HARDWARE_REVISION && changed.data().events[0].id==1);
  });
  std::cout << passed << " firmware simulation groups passed\n";
}
