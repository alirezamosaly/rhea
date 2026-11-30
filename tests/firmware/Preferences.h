#pragma once
#include <string>
#include <vector>
#include <map>
#include <cstring>
#include <algorithm>

namespace fake {
inline std::map<std::string, std::vector<unsigned char>> nvs;
inline bool failWrite = false;
}
class Preferences {
 public:
  bool begin(const char*, bool) { return true; }
  size_t getBytesLength(const char* key) { return fake::nvs[key].size(); }
  size_t getBytes(const char* key, void* output, size_t count) {
    const auto& data = fake::nvs[key]; const size_t n = std::min(count, data.size());
    std::memcpy(output, data.data(), n); return n;
  }
  size_t putBytes(const char* key, const void* input, size_t count) {
    if (fake::failWrite) { fake::failWrite = false; return 0; }
    const auto* start = static_cast<const unsigned char*>(input);
    fake::nvs[key] = std::vector<unsigned char>(start, start+count); return count;
  }
};
