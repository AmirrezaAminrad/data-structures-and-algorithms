add_library(ac_lib INTERFACE)
target_include_directories(ac_lib INTERFACE src ${CMAKE_SOURCE_DIR}/common)

add_executable(autocomplete_cli apps/autocomplete_cli.cpp)
target_link_libraries(autocomplete_cli PRIVATE ac_lib)

dsa_add_test(ac_tests tests/test_autocomplete.cpp)
target_link_libraries(ac_tests PRIVATE ac_lib)

foreach(t autocomplete_cli ac_tests)
  target_compile_definitions(${t} PRIVATE AC_PROJECT_DIR="${CMAKE_CURRENT_SOURCE_DIR}")
endforeach()
