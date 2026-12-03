add_library(ed_lib INTERFACE)
target_include_directories(ed_lib INTERFACE src ${CMAKE_SOURCE_DIR}/common)

dsa_add_test(ed_tests tests/test_edit_distance.cpp)
target_link_libraries(ed_tests PRIVATE ed_lib)

add_executable(ed_compare apps/compare.cpp)
target_link_libraries(ed_compare PRIVATE ed_lib dsa_common dsa_alloc_tracker)
target_compile_definitions(ed_compare PRIVATE ED_PROJECT_DIR="${CMAKE_CURRENT_SOURCE_DIR}")
