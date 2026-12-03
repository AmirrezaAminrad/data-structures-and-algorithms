add_library(sp_lib INTERFACE)
target_include_directories(sp_lib INTERFACE src)

dsa_add_test(sp_tests tests/test_algorithms.cpp)
target_link_libraries(sp_tests PRIVATE sp_lib)

foreach(app benchmark plot_results)
  add_executable(sp_${app} apps/${app}.cpp)
  target_link_libraries(sp_${app} PRIVATE sp_lib dsa_common)
  target_compile_definitions(sp_${app} PRIVATE SP_PROJECT_DIR="${CMAKE_CURRENT_SOURCE_DIR}")
endforeach()
