add_library(dsa_common STATIC plot.cpp)
target_include_directories(dsa_common PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
target_include_directories(dsa_common
  SYSTEM PRIVATE ${stb_SOURCE_DIR})
target_link_libraries(dsa_common PUBLIC nlohmann_json::nlohmann_json)

# dsa_add_test(<target> <sources...>) – GoogleTest executable registered with ctest.
function(dsa_add_test target)
  add_executable(${target} ${ARGN})
  target_link_libraries(${target} PRIVATE GTest::gtest_main)
  gtest_discover_tests(${target} WORKING_DIRECTORY ${CMAKE_CURRENT_SOURCE_DIR})
endfunction()

# Opt-in allocation tracking: link dsa_alloc_tracker into an executable.
# Linked statically on MinGW so no allocation crosses the libstdc++ DLL
# boundary (the DLL would otherwise use its own, untracked operator new).
add_library(dsa_alloc_tracker STATIC alloc_tracker.cpp)
target_include_directories(dsa_alloc_tracker PUBLIC ${CMAKE_CURRENT_SOURCE_DIR})
if(MINGW)
  target_link_options(dsa_alloc_tracker INTERFACE -static)
endif()
