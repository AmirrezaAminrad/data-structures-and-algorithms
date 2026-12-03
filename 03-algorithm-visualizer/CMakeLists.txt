add_library(viz_lib INTERFACE)
target_include_directories(viz_lib INTERFACE src)

dsa_add_test(viz_tests tests/test_algorithms.cpp)
target_link_libraries(viz_tests PRIVATE viz_lib)
