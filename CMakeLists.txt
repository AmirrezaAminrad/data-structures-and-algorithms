cmake_minimum_required(VERSION 3.20)
project(dsa_projects LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
  set(CMAKE_BUILD_TYPE Release)
endif()
if(MSVC)
  add_compile_options(/W4)
else()
  add_compile_options(-Wall -Wextra)
endif()

include(FetchContent)
set(INSTALL_GTEST OFF CACHE BOOL "" FORCE)
set(gtest_force_shared_crt ON CACHE BOOL "" FORCE)
FetchContent_Declare(googletest
  GIT_REPOSITORY https://github.com/google/googletest.git
  GIT_TAG v1.15.2 GIT_SHALLOW TRUE)
FetchContent_Declare(json
  GIT_REPOSITORY https://github.com/nlohmann/json.git
  GIT_TAG v3.11.3 GIT_SHALLOW TRUE)
FetchContent_Declare(stb
  GIT_REPOSITORY https://github.com/nothings/stb.git
  GIT_TAG 2c980bb59875b0d32144a71867fbdebb2f77cd20)
FetchContent_MakeAvailable(googletest json)
FetchContent_GetProperties(stb)
if(NOT stb_POPULATED)
  FetchContent_Populate(stb)
endif()

enable_testing()
include(GoogleTest)

add_subdirectory(common)
add_subdirectory(01-shortest-paths)
add_subdirectory(02-dp-edit-distance)
add_subdirectory(03-algorithm-visualizer)
add_subdirectory(04-avl-tree)
add_subdirectory(05-bloom-filter)
add_subdirectory(06-union-find-kruskal)
add_subdirectory(07-route-planner)
add_subdirectory(08-autocomplete-spellcheck)
add_subdirectory(09-huffman-compressor)
add_subdirectory(10-tower-of-hanoi)
