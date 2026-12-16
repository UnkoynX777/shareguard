cmake_minimum_required(VERSION 3.25)
project(ShareGuardNative VERSION 0.3.2 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")

if(NOT MSVC)
  message(FATAL_ERROR "ShareGuard native helper requires MSVC and the Windows SDK.")
endif()

option(SHAREGUARD_BUILD_TESTS "Build the native unit tests" ON)
option(SHAREGUARD_ASAN "Build with AddressSanitizer" OFF)

if(SHAREGUARD_ASAN)
  string(REGEX REPLACE "/RTC[1csu]*" "" CMAKE_CXX_FLAGS_DEBUG "${CMAKE_CXX_FLAGS_DEBUG}")
endif()

function(shareguard_configure target)
  target_include_directories(${target} PRIVATE ${PROJECT_SOURCE_DIR}/src)
  target_compile_definitions(${target} PRIVATE UNICODE _UNICODE WIN32_LEAN_AND_MEAN NOMINMAX _CRT_SECURE_NO_WARNINGS)
  target_compile_options(${target} PRIVATE
    /W4
    /EHsc
    /utf-8
    /permissive-
    $<$<CONFIG:Release>:/O1 /GL /Brepro>
    $<$<CONFIG:Debug>:/Od>
    $<$<BOOL:${SHAREGUARD_ASAN}>:/fsanitize=address>
  )
endfunction()

add_library(shareguard_core STATIC
  src/app/Application.cpp
  src/diagnostics/Probe.cpp
  src/logging/Logger.cpp
  src/platform/windows/WinText.cpp
  src/platform/windows/ComRuntime.cpp
  src/platform/windows/WindowsVersion.cpp
  src/platform/windows/SystemInfo.cpp
  src/platform/windows/AppIcon.cpp
  src/platform/windows/SessionMeters.cpp
  src/platform/windows/ProcessApi.cpp
  src/process/ProcessModel.cpp
  src/process/ProcessIdentity.cpp
  src/process/ProcessTree.cpp
  src/process/ProcessCatalog.cpp
  src/process/AudioSessionCatalog.cpp
  src/process/AudioSessionWatcher.cpp
  src/process/ProcessMonitor.cpp
  src/process/AudioLevels.cpp
  src/policy/AudioPolicy.cpp
  src/audio/format/AudioConverter.cpp
  src/audio/format/ChannelDownmix.cpp
  src/audio/format/Resampler.cpp
  src/audio/format/AudioFrame.cpp
  src/audio/format/WavWriter.cpp
  src/audio/buffer/AudioRingBuffer.cpp
  src/audio/capture/WasapiLoopbackSession.cpp
  src/audio/capture/LoopbackCapture.cpp
  src/audio/capture/CaptureSource.cpp
  src/audio/capture/ProcessCapturePool.cpp
  src/audio/engine/SourceJitter.cpp
  src/audio/engine/PacketTimer.cpp
  src/audio/engine/AudioPolicyEngine.cpp
  src/audio/engine/AudioEngine.cpp
  src/messaging/Protocol.cpp
  src/messaging/NativeMessagingHost.cpp
  src/messaging/MessageDispatcher.cpp
  src/messaging/generated/ProtocolMessages.cpp
)
shareguard_configure(shareguard_core)
find_package(nlohmann_json CONFIG REQUIRED)
target_link_libraries(shareguard_core PUBLIC mmdevapi ole32 avrt uuid version winmm user32 shell32 windowscodecs PRIVATE nlohmann_json::nlohmann_json)

add_executable(shareguard-native src/main.cpp)
shareguard_configure(shareguard-native)
target_link_libraries(shareguard-native PRIVATE shareguard_core)
target_link_options(shareguard-native PRIVATE
  /OPT:REF
  /OPT:ICF
  /INCREMENTAL:NO
  $<$<CONFIG:Release>:/LTCG /Brepro>
)

if(SHAREGUARD_BUILD_TESTS)
  enable_testing()
  add_subdirectory(tests)
endif()
