#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace shareguard {

std::vector<std::uint8_t> executableIconPng(const std::wstring& path, unsigned size);

}
