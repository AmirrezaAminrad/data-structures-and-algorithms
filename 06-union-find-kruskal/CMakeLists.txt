add_library(uf_lib INTERFACE)
target_include_directories(uf_lib INTERFACE src)

dsa_add_test(uf_tests tests/test_union_find.cpp tests/test_kruskal.cpp)
target_link_libraries(uf_tests PRIVATE uf_lib)

foreach(app benchmark demo_dynamic_connectivity)
  add_executable(uf_${app} apps/${app}.cpp)
  target_link_libraries(uf_${app} PRIVATE uf_lib dsa_common)
  target_compile_definitions(uf_${app} PRIVATE UF_PROJECT_DIR="${CMAKE_CURRENT_SOURCE_DIR}")
endforeach()
