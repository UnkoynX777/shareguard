#include "process/AudioSessionCatalog.hpp"

#include "platform/windows/ProcessApi.hpp"

namespace shareguard {

AudioSessionProcesses AudioSessionCatalog::processes() const { return audioSessionProcesses(); }

}
