add_library(hanoi_lib INTERFACE)
target_include_directories(hanoi_lib INTERFACE src)

dsa_add_test(hanoi_tests tests/test_hanoi.cpp)
target_link_libraries(hanoi_tests PRIVATE hanoi_lib)

add_executable(hanoi_compare apps/compare.cpp)
target_link_libraries(hanoi_compare PRIVATE hanoi_lib dsa_common dsa_alloc_tracker)
target_compile_definitions(hanoi_compare PRIVATE HANOI_PROJECT_DIR="${CMAKE_CURRENT_SOURCE_DIR}")
