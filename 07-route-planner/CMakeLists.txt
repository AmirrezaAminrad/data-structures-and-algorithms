add_library(route_lib INTERFACE)
target_include_directories(route_lib INTERFACE src)
target_link_libraries(route_lib INTERFACE nlohmann_json::nlohmann_json)

dsa_add_test(route_tests tests/test_route_planner.cpp)
target_link_libraries(route_tests PRIVATE route_lib)
target_compile_definitions(route_tests PRIVATE ROUTE_PROJECT_DIR="${CMAKE_CURRENT_SOURCE_DIR}")

add_executable(plan_route apps/plan_route.cpp)
target_link_libraries(plan_route PRIVATE route_lib dsa_common)
target_compile_definitions(plan_route PRIVATE ROUTE_PROJECT_DIR="${CMAKE_CURRENT_SOURCE_DIR}")
