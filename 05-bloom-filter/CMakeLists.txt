add_library(bloom_lib INTERFACE)
target_include_directories(bloom_lib INTERFACE src)

dsa_add_test(bloom_tests tests/test_bloom_filter.cpp)
target_link_libraries(bloom_tests PRIVATE bloom_lib)

add_executable(bloom_experiments apps/experiments.cpp)
target_link_libraries(bloom_experiments PRIVATE bloom_lib dsa_common dsa_alloc_tracker)
target_compile_definitions(bloom_experiments PRIVATE BLOOM_PROJECT_DIR="${CMAKE_CURRENT_SOURCE_DIR}")
