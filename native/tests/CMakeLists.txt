find_package(doctest CONFIG REQUIRED)

add_executable(shareguard-tests
  TestMain.cpp
  AudioPolicyEngineTests.cpp
  PolicyMailboxTests.cpp
  AudioRingBufferTests.cpp
  AudioFormatTests.cpp
  SourceJitterTests.cpp
  PrivacyGateTests.cpp
  ProtocolMessageTests.cpp
  ProcessTreeTests.cpp
  AudioLevelsTests.cpp
)
shareguard_configure(shareguard-tests)
target_include_directories(shareguard-tests PRIVATE ${CMAKE_CURRENT_SOURCE_DIR})
target_link_libraries(shareguard-tests PRIVATE shareguard_core doctest::doctest)

include(${doctest_DIR}/doctest.cmake)
doctest_discover_tests(shareguard-tests)
