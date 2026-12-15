#include "led_effects.h"
#include <algorithm>
#include <cmath>

namespace rhea { namespace led {
namespace {
struct Color { uint8_t r, g, b; };
Color hsv(float h, float s, float v) {
  h = h - std::floor(h); const float i = std::floor(h * 6.0f), f = h * 6.0f - i;
  const float p=v*(1-s), q=v*(1-s*f), t=v*(1-s*(1-f));
  switch (int(i) % 6) { case 0:return {uint8_t(v*255),uint8_t(t*255),uint8_t(p*255)}; case 1:return {uint8_t(q*255),uint8_t(v*255),uint8_t(p*255)}; case 2:return {uint8_t(p*255),uint8_t(v*255),uint8_t(t*255)}; case 3:return {uint8_t(p*255),uint8_t(q*255),uint8_t(v*255)}; case 4:return {uint8_t(t*255),uint8_t(p*255),uint8_t(v*255)}; default:return {uint8_t(v*255),uint8_t(p*255),uint8_t(q*255)}; }
}
Color mix(Color a, Color b, float t) { t=std::max(0.0f,std::min(1.0f,t)); return {uint8_t(a.r+(b.r-a.r)*t),uint8_t(a.g+(b.g-a.g)*t),uint8_t(a.b+(b.b-a.b)*t)}; }
Color base(const UserSettings& s, size_t i, size_t n, float phase) {
  const Color a{s.red,s.green,s.blue}, b{s.secondaryRed,s.secondaryGreen,s.secondaryBlue};
  const float p = (float(i)/float(std::max<size_t>(1,n)) + phase);
  switch (s.ledPattern) {
    case UserSettings::LedPattern::Rainbow: return hsv(p, 1, 1);
    case UserSettings::LedPattern::ColorWave: return mix(a,b,0.5f+0.5f*std::sin(p*6.283185f));
    case UserSettings::LedPattern::StaticGradient: return mix(a,b,float(i)/float(std::max<size_t>(1,n-1)));
    case UserSettings::LedPattern::Aurora: return hsv(0.48f+0.16f*std::sin(p*6.283185f)+0.06f*std::sin(p*18.849f), 0.8f, 0.55f+0.45f*std::sin(p*12.566f)*0.5f+0.25f);
    default: return a;
  }
}
}
void render(const UserSettings& s, LightEffect signal, uint32_t now, uint32_t* pixels, size_t n, uint32_t epoch, uint16_t touchMask, int tiltXMg, int tiltYMg, Storage::SensorLight tiltLight, Storage::SensorLight touchLight) {
  if (!pixels || !n) return;
  const int64_t localMinutes=int64_t(epoch/60)+s.utcOffsetMinutes;
  const uint16_t minute=uint16_t((localMinutes%1440+1440)%1440);
  if ((!s.ledOn && !s.automaticLights) || (!epoch && s.quietStart!=s.quietEnd) ||
      (epoch && inQuietHours(minute,s.quietStart,s.quietEnd))) {
    std::fill(pixels,pixels+n,0); return;
  }
  UserSettings active=s;
  const bool reminding=signal==LightEffect::Reminder && s.automaticLights;
  if (reminding) {
    const auto& p=s.reminderLight;
    active.ledOn=true;
    active.ledPattern=static_cast<UserSettings::LedPattern>(p.pattern);
    active.red=p.red; active.green=p.green; active.blue=p.blue; active.brightness=p.brightness;
    active.secondaryRed=p.secondaryRed; active.secondaryGreen=p.secondaryGreen; active.secondaryBlue=p.secondaryBlue;
    active.effectSpeed=p.speed; active.effectDirection=p.direction; active.progress=p.progress;
  }
  if (!s.touchFeedback || reminding) touchMask=0;
  const float phase=(float(now)*std::max<uint8_t>(1,active.effectSpeed)/100000.0f)*(active.effectDirection?1.0f:-1.0f);
  for (size_t i=0;i<n;++i) {
    Color c=base(active,i,n,phase); float level=1.0f;
    uint8_t brightness=active.brightness;
    switch(active.ledPattern) {
      case UserSettings::LedPattern::Breathing: level=0.15f+0.85f*(0.5f+0.5f*std::sin(phase*6.283185f)); break;
      case UserSettings::LedPattern::Comet: {
        float head=std::fmod(phase*float(n),float(n));
        if (head<0) head+=float(n);
        float d=head-float(i);
        if (d<0) d+=float(n);
        level=d<=active.cometTail?1.0f-d/std::max<uint8_t>(1,active.cometTail):0.02f;
        c={active.red,active.green,active.blue}; break;
      }
      case UserSettings::LedPattern::Progress: level=(i < (size_t(active.progress)*n+99)/100)?1.0f:0.03f; c=i < (size_t(active.progress)*n+99)/100?Color{active.red,active.green,active.blue}:Color{active.secondaryRed,active.secondaryGreen,active.secondaryBlue}; break;
      default: break;
    }
    if (!active.ledOn) level=0;
    if (!reminding && (tiltXMg || tiltYMg)) {
      // LED 0 faces -X; increasing indices turn toward -Y.
      const float angle = 6.283185f * float(i) / float(n);
      const float projection = -tiltXMg * std::cos(angle) - tiltYMg * std::sin(angle);
      level = std::max(0.0f, std::min(1.0f, projection / 1000.0f));
      c = {tiltLight.red,tiltLight.green,tiltLight.blue}; brightness=tiltLight.brightness;
    }
    const size_t channel=i*Channels/n;
    if (touchMask & (1U<<channel)) { c={touchLight.red,touchLight.green,touchLight.blue}; level=1; brightness=touchLight.brightness; }
    brightness=std::min<uint8_t>(brightness,64); pixels[i]=((uint32_t(uint8_t(c.r*level))*brightness/255)<<16)|((uint32_t(uint8_t(c.g*level))*brightness/255)<<8)|(uint32_t(uint8_t(c.b*level))*brightness/255);
  }
}
}}
