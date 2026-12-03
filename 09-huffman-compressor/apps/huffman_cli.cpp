// Usage:
//   huffman compress   <input> <output>
//   huffman decompress <input> <output>
#include <cstdio>
#include <exception>
#include <fstream>
#include <iterator>
#include <string>

#include "huffman.hpp"

namespace {

huff::Bytes read_file(const std::string& path) {
  std::ifstream f(path, std::ios::binary);
  if (!f) throw std::runtime_error("cannot open " + path);
  return huff::Bytes(std::istreambuf_iterator<char>(f), std::istreambuf_iterator<char>());
}

void write_file(const std::string& path, const huff::Bytes& data) {
  std::ofstream f(path, std::ios::binary);
  if (!f) throw std::runtime_error("cannot write " + path);
  f.write(reinterpret_cast<const char*>(data.data()), std::streamsize(data.size()));
}

}  // namespace

int main(int argc, char** argv) {
  if (argc != 4 || (std::string(argv[1]) != "compress" && std::string(argv[1]) != "decompress")) {
    std::fprintf(stderr, "usage: %s compress|decompress <input> <output>\n", argv[0]);
    return 2;
  }
  try {
    const std::string cmd = argv[1];
    const huff::Bytes data = read_file(argv[2]);
    if (cmd == "compress") {
      const huff::Bytes blob = huff::compress(data);
      write_file(argv[3], blob);
      const double ratio = huff::compression_ratio(data, blob);
      std::printf("compressed %zu -> %zu bytes (ratio %.3f, %.1f%% saved)\n", data.size(),
                  blob.size(), ratio, (1 - ratio) * 100);
    } else {
      const huff::Bytes out = huff::decompress(data);
      write_file(argv[3], out);
      std::printf("decompressed %zu -> %zu bytes\n", data.size(), out.size());
    }
  } catch (const std::exception& e) {
    std::fprintf(stderr, "error: %s\n", e.what());
    return 1;
  }
  return 0;
}
