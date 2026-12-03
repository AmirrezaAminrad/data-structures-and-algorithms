add_library(huffman_lib INTERFACE)
target_include_directories(huffman_lib INTERFACE src)

add_executable(huffman apps/huffman_cli.cpp)
target_link_libraries(huffman PRIVATE huffman_lib)

dsa_add_test(huffman_tests tests/test_huffman.cpp)
target_link_libraries(huffman_tests PRIVATE huffman_lib)
target_compile_definitions(huffman_tests PRIVATE
  HUFFMAN_PROJECT_DIR="${CMAKE_CURRENT_SOURCE_DIR}"
  HUFFMAN_CLI_PATH="$<TARGET_FILE:huffman>")
add_dependencies(huffman_tests huffman)
