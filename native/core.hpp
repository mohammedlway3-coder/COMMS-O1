#pragma once
#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>
namespace comms {
constexpr std::size_t kMaxPayload = 16 * 1024 * 1024;
// Small native core for validating and framing messages; networking and cryptography
// should use vetted platform/library implementations, not custom primitives.
struct Frame { std::uint32_t length; std::vector<std::uint8_t> payload; };
bool validatePayloadSize(std::size_t bytes);
std::string version();
}