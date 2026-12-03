add_library(avl_lib INTERFACE)
target_include_directories(avl_lib INTERFACE src)

dsa_add_test(avl_tests tests/test_avl.cpp)
target_link_libraries(avl_tests PRIVATE avl_lib)
