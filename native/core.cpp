#include "core.hpp"
namespace comms {
bool validatePayloadSize(std::size_t bytes) { return bytes <= kMaxPayload; }
std::string version() { return "COMMS-O1 native core 0.1"; }
}